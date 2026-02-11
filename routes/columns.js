const express = require('express');
const Column = require('../models/Column');
const Project = require('../models/Project');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Get all columns for a project
router.get('/project/:projectId', async (req, res) => {
  try {
    // Check if user has access to this project
    const project = await Project.findOne({
      _id: req.params.projectId,
      members: req.user.userId
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      });
    }

    const columns = await Column.find({ project: req.params.projectId }).sort({ order: 1 });

    res.json({
      success: true,
      columns
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching columns',
      error: error.message
    });
  }
});

// Create new column
router.post('/', async (req, res) => {
  try {
    const { name, project, order } = req.body;

    // Check if user has access to this project
    const projectDoc = await Project.findOne({
      _id: project,
      members: req.user.userId
    });

    if (!projectDoc) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      });
    }

    const column = new Column({ name, project, order });
    await column.save();

    res.status(201).json({
      success: true,
      message: 'Column created successfully',
      column
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating column',
      error: error.message
    });
  }
});

// Update column
router.put('/:id', async (req, res) => {
  try {
    const { name, order } = req.body;

    const column = await Column.findById(req.params.id);

    if (!column) {
      return res.status(404).json({
        success: false,
        message: 'Column not found'
      });
    }

    // Check if user has access to this project
    const project = await Project.findOne({
      _id: column.project,
      members: req.user.userId
    });

    if (!project) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    column.name = name || column.name;
    column.order = order !== undefined ? order : column.order;
    await column.save();

    res.json({
      success: true,
      message: 'Column updated successfully',
      column
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating column',
      error: error.message
    });
  }
});

// Delete column
router.delete('/:id', async (req, res) => {
  try {
    const column = await Column.findById(req.params.id);

    if (!column) {
      return res.status(404).json({
        success: false,
        message: 'Column not found'
      });
    }

    // Check if user has access to this project
    const project = await Project.findOne({
      _id: column.project,
      members: req.user.userId
    });

    if (!project) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Delete all tickets in this column
    const Ticket = require('../models/Ticket');
    await Ticket.deleteMany({ column: req.params.id });

    await Column.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Column deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting column',
      error: error.message
    });
  }
});

module.exports = router;
