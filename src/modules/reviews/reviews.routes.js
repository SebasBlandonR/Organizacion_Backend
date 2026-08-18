const router = require('express').Router();
const reviewsCtrl = require('./reviews.controller');

router.post('/', reviewsCtrl.crearReview);
router.get('/', reviewsCtrl.listarPublicadas);
router.get('/todas', reviewsCtrl.listarTodas);
router.post('/publicar', reviewsCtrl.publicarReview);
router.delete('/:id', reviewsCtrl.eliminarReview);

module.exports = router;
