const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  listProjects,
  getProjectScans,
  deleteProject,
} = require('../controllers/projectController');

const router = express.Router();

router.get('/', asyncHandler(listProjects));
router.get('/:id/scans', asyncHandler(getProjectScans));
router.delete('/:id', asyncHandler(deleteProject));

module.exports = router;
