const M = require('../models');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');

const fail = (status, message) => Object.assign(new Error(message), { status });
const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const defs = {
    projects: ['Project', ['name', 'address', 'leader', 'status', 'photo']],
    tasks: ['Task', ['project', 'name', 'note', 'target', 'unit', 'photo']],
    materials: ['Material', ['project', 'name', 'note', 'quantity', 'unit', 'minStock', 'photo']],
    workers: ['Worker', ['project', 'name', 'note', 'quantity', 'photo']],
    reports: ['Report', ['project', 'name', 'note', 'task', 'quantity', 'photo']],
    requests: ['Request', ['project', 'name', 'note', 'quantity', 'unit', 'status', 'reviewNote', 'photo']],
    inspections: ['Inspection', ['project', 'name', 'note', 'status', 'reviewNote', 'photo']]
};
exports.defs = defs;
const own = ['reports', 'requests', 'inspections'];
const decisions = ['requests', 'inspections'];
const qrTypes = ['projects', 'tasks', 'materials', 'workers', 'reports', 'requests', 'inspections'];
const isAdmin = u => u.role === 'admin';
const ids = async u => (await M.Project.find(isAdmin(u) ? {} : { leader: u.id }).select('_id')).map(x => x._id);
const scope = async (k, u) => isAdmin(u) ? {} : k === 'projects'
    ? { leader: u.id }
    : { project: { $in: await ids(u) }, ...(own.includes(k) ? { author: u.id } : {}) };

exports.login = async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password)
        throw fail(400, 'Vui lòng nhập email và mật khẩu');
    const u = await M.User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!u || !await bcrypt.compare(password, u.password)) throw fail(401, 'Sai tài khoản hoặc mật khẩu');
    res.json({ token: jwt.sign({ sub: u.id }, process.env.JWT_SECRET, { expiresIn: '8h' }),
        user: { id: u.id, name: u.name, role: u.role } });
};
exports.profile = (req, res) => res.json({ _id: req.user.id, id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role });
exports.users = async (req, res) => res.json(await M.User.find({ role: 'leader' }).select('name email role'));

function checkPhoto(value) {
    if (value === '') return;
    if (typeof value !== 'string' || value.length > 1800000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))
        throw fail(400, 'Ảnh phải là JPEG, tối đa khoảng 1,3 MB sau khi nén');
    const bytes = Buffer.from(value.slice(value.indexOf(',') + 1), 'base64');
    if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
        throw fail(400, 'Dữ liệu ảnh JPEG không hợp lệ');
}
function payload(req, k, admin) {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw fail(400, 'Dữ liệu không hợp lệ');
    const data = {};
    for (const f of defs[k][1]) {
        if (!Object.hasOwn(req.body, f) || (!admin && ['status', 'reviewNote'].includes(f))) continue;
        const value = req.body[f];
        if (['project', 'leader', 'task'].includes(f)) {
            if (!validId(value)) throw fail(400, 'Mã liên kết không hợp lệ');
        } else if (['target', 'quantity', 'minStock'].includes(f)) {
            if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e9)
                throw fail(400, 'Số lượng hoặc khối lượng phải từ 0 đến 1 tỷ');
        } else if (f === 'photo') checkPhoto(value);
        else if (typeof value !== 'string' || value.length > 500) throw fail(400, 'Nội dung không hợp lệ hoặc quá 500 ký tự');
        data[f] = value;
    }
    return data;
}
async function scopedRecord(k, id, u) {
    if (!validId(id)) throw fail(400, 'Mã dữ liệu không hợp lệ');
    const row = await M[defs[k][0]].findOne({ ...await scope(k, u), _id: id });
    if (!row) throw fail(404, 'Không tìm thấy hoặc không có quyền truy cập');
    return row;
}
exports.crud = (k, op) => async (req, res) => {
    const Model = M[defs[k][0]], u = req.user, admin = isAdmin(u);
    if (op === 'list') {
        const filter = await scope(k, u);
        if (req.query.q) {
            const q = String(req.query.q).slice(0, 150).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filter.name = { $regex: q, $options: 'i' };
        }
        if (req.query.project && k !== 'projects') {
            if (!validId(req.query.project)) throw fail(400, 'Mã công trình không hợp lệ');
            filter.$and = [{ project: req.query.project }];
        }
        if (req.query.status && ['projects', ...decisions].includes(k)) filter.status = String(req.query.status);
        // Giữ hợp đồng API cũ: trả mảng. Danh sách giới hạn 200 bản ghi.
        const query = Model.find(filter).sort({ createdAt: -1 }).limit(200);
        if (req.query.compact === '1') query.select('-photo');
        return res.json(await query);
    }
    let old;
    if (op !== 'create') {
        old = await scopedRecord(k, req.params.id, u);
        if (op === 'detail') return res.json(old);
    }
    if (!admin && !own.includes(k)) throw fail(403, 'Không có quyền thay đổi dữ liệu');
    if (!admin && old && old.status && old.status !== 'Chờ duyệt') throw fail(403, 'Yêu cầu đã được xử lý');
    if (op === 'delete') {
        if (k === 'projects') {
            const children = await Promise.all(Object.values(defs).filter(x => x[0] !== 'Project').map(x => M[x[0]].exists({ project: old.id })));
            if (children.some(Boolean)) throw fail(409, 'Công trình còn dữ liệu liên quan; hãy xử lý trước khi xóa');
        }
        if (k === 'tasks' && await M.Report.exists({ task: old.id })) throw fail(409, 'Hạng mục còn báo cáo tiến độ');
        await old.deleteOne();
        return res.json({ message: 'Đã xóa' });
    }
    const data = payload(req, k, admin);
    if (old && data.project && String(old.project) !== data.project) throw fail(400, 'Không được đổi công trình của bản ghi');
    if (k === 'projects') {
        if (data.leader && !await M.User.exists({ _id: data.leader, role: 'leader' }))
            throw fail(400, 'Tổ trưởng không hợp lệ');
    } else {
        const project = data.project || old?.project;
        if (!project || !await M.Project.exists({ _id: project, ...(!admin ? { leader: u.id } : {}) }))
            throw fail(403, 'Công trình không hợp lệ hoặc không được giao');
        if (k === 'reports' && !await M.Task.exists({ _id: data.task || old?.task, project }))
            throw fail(400, 'Hạng mục không thuộc công trình đã chọn');
    }
    if (!old && own.includes(k)) data.author = u.id;
    const result = old ? await Object.assign(old, data).save() : await Model.create(data);
    res.status(old ? 200 : 201).json(result);
};
exports.qr = async (req, res) => {
    const { resource, id } = req.params;
    if (!qrTypes.includes(resource)) throw fail(400, 'Loại mã QR không được hỗ trợ');
    const row = await scopedRecord(resource, id, req.user);
    // Đặt PUBLIC_BASE_URL khi triển khai HTTPS hoặc khi có nhiều card mạng.
    let base = process.env.PUBLIC_BASE_URL;
    if (!base) {
        const interfaces = require('node:os').networkInterfaces();
        const addresses = Object.entries(interfaces).flatMap(([name, list]) =>
            (list || []).filter(a => !a.internal && a.family === 'IPv4' &&
                /^(10[.]|192[.]168[.]|172[.](1[6-9]|2[0-9]|3[01])[.])/.test(a.address))
                .map(a => ({name, ip:a.address})));
        const network = addresses.find(a => /^wi-?fi/i.test(a.name)) || addresses[0];
        if (!network) throw fail(400, 'Hãy cấu hình PUBLIC_BASE_URL trong .env để tạo mã QR.');
        base = 'http://' + network.ip + ':' + req.socket.localPort;
    }
    const url = new URL(base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
        throw fail(400, 'Kiểm tra PUBLIC_BASE_URL trong .env');
    const code = url.origin + '/' + resource + '?sp=' + resource + ':' + row.id;
    res.json({ code, image: await QRCode.toDataURL(code, { width: 480, margin: 4, errorCorrectionLevel: 'M' }) });
};
exports.dashboard = async (req, res) => {
    const u = req.user;
    const out = {};
    await Promise.all(Object.keys(defs).map(async k => {
        out[k] = await M[defs[k][0]].countDocuments(await scope(k, u));
    }));
    const tasks = await M.Task.find(await scope('tasks', u)).select('name project target unit').lean();
    const sums = await M.Report.aggregate([
        { $match: { task: { $in: tasks.map(t => t._id) } } },
        { $group: { _id: '$task', actual: { $sum: '$quantity' } } }
    ]);
    const byTask = new Map(sums.map(r => [String(r._id), r.actual]));
    out.progress = tasks.map(t => {
        const actual = byTask.get(String(t._id)) || 0;
        return { id: String(t._id), project: String(t.project), name: t.name, unit: t.unit, target: t.target, actual,
            percent: t.target ? Math.round(actual / t.target * 100) : 0 };
    });
    out.lowStock = await M.Material.countDocuments({ ...await scope('materials', u), $expr: { $lte: ['$quantity', { $ifNull: ['$minStock', 0] }] } });
    out.pendingRequests = await M.Request.countDocuments({ ...await scope('requests', u), status: 'Chờ duyệt' });
    out.pendingInspections = await M.Inspection.countDocuments({ ...await scope('inspections', u), status: 'Chờ duyệt' });
    out.completedProjects = await M.Project.countDocuments({ ...await scope('projects', u), status: 'Hoàn thành' });
    res.json(out);
};
