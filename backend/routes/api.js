const r = require('express').Router();
const c = require('../controllers/api');
const { auth, admin } = require('../middleware/auth');
const wrap = f => (q, s, n) => Promise.resolve().then(() => f(q, s, n)).catch(n);

r.post('/auth/login', wrap(c.login));
r.use(auth);
r.get('/profile', c.profile);
r.get('/users', admin, wrap(c.users));
r.get('/dashboard', wrap(c.dashboard));
r.get('/qr/:resource/:id', wrap(c.qr));
for (const k of Object.keys(c.defs)) {
    r.get('/' + k, wrap(c.crud(k, 'list')));
    r.post('/' + k, wrap(c.crud(k, 'create')));
    r.get('/' + k + '/:id', wrap(c.crud(k, 'detail')));
    r.put('/' + k + '/:id', wrap(c.crud(k, 'update')));
    r.delete('/' + k + '/:id', wrap(c.crud(k, 'delete')));
}
module.exports = r;
