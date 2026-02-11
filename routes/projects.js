const express = require('express');
const Project = require('../models/Project');
const Column = require('../models/Column');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Get all projects for the current user
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find({
      members: req.user.userId
    }).populate('owner', 'username email').populate('members', 'username email');

    res.json({
      success: true,
      projects
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching projects',
      error: error.message
    });
  }
});

// Get single project by ID
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      members: req.user.userId
    }).populate('owner', 'username email').populate('members', 'username email');

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      });
    }

    res.json({
      success: true,
      project
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching project',
      error: error.message
    });
  }
});

// Create new project
router.post('/', async (req, res) => {
  try {
    const { name, description, color } = req.body;

    const project = new Project({
      name,
      description,
      color,
      owner: req.user.userId,
      members: [req.user.userId]
    });

    await project.save();

    // Create default columns
    const defaultColumns = [
      { name: 'To Do', project: project._id, order: 0 },
      { name: 'In Progress', project: project._id, order: 1 },
      { name: 'Done', project: project._id, order: 2 }
    ];

    await Column.insertMany(defaultColumns);

    await project.populate('owner', 'username email');
    await project.populate('members', 'username email');

    res.status(201).json({
      success: true,
      message: 'Project created successfully',
      project
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating project',
      error: error.message
    });
  }
});

// Update project
router.put('/:id', async (req, res) => {
  try {
    const { name, description, color } = req.body;

    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, owner: req.user.userId },
      { name, description, color },
      { new: true, runValidators: true }
    ).populate('owner', 'username email').populate('members', 'username email');

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or you are not the owner'
      });
    }

    res.json({
      success: true,
      message: 'Project updated successfully',
      project
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating project',
      error: error.message
    });
  }
});

// Delete project
router.delete('/:id', async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      owner: req.user.userId
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or you are not the owner'
      });
    }

    // Delete all columns and tickets associated with this project
    await Column.deleteMany({ project: req.params.id });
    const Ticket = require('../models/Ticket');
    await Ticket.deleteMany({ project: req.params.id });

    res.json({
      success: true,
      message: 'Project deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting project',
      error: error.message
    });
  }
});

module.exports = router;
