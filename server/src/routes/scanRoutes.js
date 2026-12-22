const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { validateScanRequest } = require('../middleware/validate');
const { scanLimiter } = require('../middleware/rateLimiter');
const { createScan, getScan, compareScans } = require('../controllers/scanController');

const router = express.Router();

router.post('/', scanLimiter, validateScanRequest, asyncHandler(createScan));
// Must stay before '/:id', otherwise "compare" would be treated as an id.
router.get('/compare', asyncHandler(compareScans));
router.get('/:id', asyncHandler(getScan));

module.exports = router;
