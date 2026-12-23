const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireAuth } = require('../middleware/requireAuth');
const {
  listProjects,
  getProjectScans,
  deleteProject,
} = require('../controllers/projectController');

const router = express.Router();

// Every project route requires a logged-in user.
router.use(requireAuth);

router.get('/', asyncHandler(listProjects));
router.get('/:id/scans', asyncHandler(getProjectScans));
router.delete('/:id', asyncHandler(deleteProject));

module.exports = router;
