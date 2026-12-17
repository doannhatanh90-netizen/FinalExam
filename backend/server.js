require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const app = express();

if (!process.env.JWT_SECRET || !process.env.MONGODB_URI) throw Error('Thiếu cấu hình .env');
if (process.env.RENDER === 'true' || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(helmet({
    contentSecurityPolicy: { directives: {
        imgSrc: ["'self'", "data:", "blob:"],
        scriptSrc: ["'self'"],
        workerSrc: ["'self'", "blob:"],
        upgradeInsecureRequests: null
    }}
}));
app.use((q, s, n) => { s.set('Permissions-Policy', 'camera=(self), microphone=()'); n(); });
app.use(express.json({ limit: '2mb' }));
app.use('/api/auth', rateLimit({ windowMs: 60000, limit: 20, message: { message: 'Thử đăng nhập quá nhiều lần. Vui lòng đợi một phút.' } }));
app.use('/api', (q, s, n) => { s.set('Cache-Control', 'no-store'); n(); });
const vendor = (url, candidates) => app.get(url, (q, s, n) => {
    const file = candidates.map(x => path.join(__dirname, 'node_modules', x)).find(x => fs.existsSync(x));
    return file ? s.sendFile(file) : n();
});
vendor('/vendor/chart.js', ['chart.js/dist/chart.umd.js', 'chart.js/dist/chart.umd.min.js', 'chart.js/dist/chart.umd.cjs']);
vendor('/vendor/html5-qrcode.js', ['html5-qrcode/html5-qrcode.min.js', 'html5-qrcode/dist/html5-qrcode.min.js']);
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use('/api', require('./routes/api'));
app.get('/', (q, s) => s.redirect('/dashboard'));
const pages = ['login', 'dashboard', 'projects', 'tasks', 'materials', 'workers', 'reports', 'requests', 'inspections', 'scan'];
app.get('/:page', (q, s, n) => pages.includes(q.params.page) ? s.render('index', { page: q.params.page }) : n());
app.use((q, s) => s.status(404).json({ message: 'Không tìm thấy' }));
app.use((e, q, s, n) => {
    const status = e.status || (['ValidationError', 'CastError'].includes(e.name) ? 400 : e.code === 11000 ? 409 : 500);
    s.status(status).json({ message: status === 500 ? 'Lỗi máy chủ' : status === 413 ? 'Ảnh hoặc dữ liệu vượt kích thước cho phép' : e.message });
});
require('./config/db')().then(() => {
    console.log('Đã kết nối MongoDB Atlas.');
    const port = process.env.PORT || 3000;
    app.listen(port, () => console.log('SiteProgress đang chạy tại cổng ' + port));
}).catch(e => {
    console.error('Không thể kết nối MongoDB. Kiểm tra IP Access List, URI và mạng.', e.name);
    process.exitCode = 1;
});
