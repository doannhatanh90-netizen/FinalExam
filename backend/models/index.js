const mongoose = require('mongoose');
const S = mongoose.Schema;
const ref = (name, required = true) => ({ type: S.Types.ObjectId, ref: name, required });
const str = (required = true) => ({ type: String, required, trim: true, maxlength: 500 });
const num = (max = 1e9) => ({ type: Number, required: true, min: 0, max, validate: Number.isFinite });
const photo = () => ({ type: String, maxlength: 1800000 });
const model = (name, fields) => mongoose.model(name, new S(fields, { timestamps: true }));
const User = model('User', {
    name: str(), email: { ...str(), unique: true, lowercase: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'leader'], required: true }
});
const Project = model('Project', {
    name: str(), address: str(), leader: ref('User'), photo: photo(),
    status: { type: String, enum: ['Đang thi công', 'Hoàn thành'], default: 'Đang thi công' }
});
const base = () => ({ project: ref('Project'), name: str(), note: str(false), photo: photo() });
const Task = model('Task', { ...base(), target: num(), unit: str() });
const Material = model('Material', {
    ...base(), quantity: num(), unit: str(),
    minStock: { ...num(), required: false, default: 0 }
});
const Worker = model('Worker', { ...base(), quantity: num() });
const Report = model('Report', { ...base(), task: ref('Task'), quantity: num(), author: ref('User') });
const approval = () => ({ type: String, enum: ['Chờ duyệt', 'Đã duyệt', 'Từ chối'], default: 'Chờ duyệt' });
const Request = model('Request', {
    ...base(), quantity: num(), unit: str(), author: ref('User'),
    status: approval(), reviewNote: str(false)
});
const Inspection = model('Inspection', { ...base(), author: ref('User'), status: approval(), reviewNote: str(false) });
module.exports = { User, Project, Task, Material, Worker, Report, Request, Inspection };
