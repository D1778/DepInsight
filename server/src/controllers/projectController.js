const Project = require('../models/Project');
const Scan = require('../models/Scan');
const { ApiError } = require('../utils/ApiError');
const { assertObjectId } = require('../utils/objectId');

async function listProjects(req, res) {
  const projects = await Project.find().sort({ updatedAt: -1 }).lean();
  res.json({ success: true, data: projects });
}

async function getProjectScans(req, res) {
  assertObjectId(req.params.id);
  const exists = await Project.exists({ _id: req.params.id });
  if (!exists) throw new ApiError(404, 'NOT_FOUND', 'Project not found');

  const scans = await Scan.find({ project: req.params.id })
    .select('score grade summary createdAt')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: scans });
}

async function deleteProject(req, res) {
  assertObjectId(req.params.id);
  const project = await Project.findByIdAndDelete(req.params.id);
  if (!project) throw new ApiError(404, 'NOT_FOUND', 'Project not found');

  const { deletedCount } = await Scan.deleteMany({ project: project._id });
  res.json({ success: true, data: { deleted: true, scansDeleted: deletedCount } });
}

module.exports = { listProjects, getProjectScans, deleteProject };
