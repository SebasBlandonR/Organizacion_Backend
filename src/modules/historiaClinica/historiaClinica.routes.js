const router = require('express').Router();
const historiaClinicaController = require('./historiaClinica.controller');

router.post('/', historiaClinicaController.registrar);
router.get('/', historiaClinicaController.listar);
router.get('/:id', historiaClinicaController.obtener);
router.put('/:id', historiaClinicaController.editar);
router.get('/:id/pdf', historiaClinicaController.generarPdf);
router.patch('/estado/:id', historiaClinicaController.cambiarEstado);

module.exports = router;
