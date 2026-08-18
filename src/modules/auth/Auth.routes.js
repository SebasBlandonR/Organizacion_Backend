const router = require('express').Router();
const authCtrl = require('./auth.controller');

router.post('/login', authCtrl.login);
router.post('/recuperar', authCtrl.solicitarRecuperacion);
router.post('/reset', authCtrl.resetPassword);

module.exports = router;
