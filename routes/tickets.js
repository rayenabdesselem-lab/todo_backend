const express = require('express');
const Ticket = require('../models/Ticket');
const Project = require('../models/Project');
const Column = require('../models/Column');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Get all tickets for a project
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

    const tickets = await Ticket.find({ project: req.params.projectId })
      .sort({ order: 1 })
      .populate('assignedTo', 'username email');

    res.json({
      success: true,
      tickets
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching tickets',
      error: error.message
    });
  }
});

// Get tickets by column
router.get('/column/:columnId', async (req, res) => {
  try {
    const column = await Column.findById(req.params.columnId);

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

    const tickets = await Ticket.find({ column: req.params.columnId })
      .sort({ order: 1 })
      .populate('assignedTo', 'username email');

    res.json({
      success: true,
      tickets
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching tickets',
      error: error.message
    });
  }
});

// Create new ticket
router.post('/', async (req, res) => {
  try {
    const { title, description, column, project, priority, tags, assignedTo } = req.body;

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

    // Get the highest order number in this column
    const highestOrderTicket = await Ticket.findOne({ column }).sort({ order: -1 });
    const order = highestOrderTicket ? highestOrderTicket.order + 1 : 0;

    const ticket = new Ticket({
      title,
      description,
      column,
      project,
      priority,
      tags,
      assignedTo,
      order
    });

    await ticket.save();
    await ticket.populate('assignedTo', 'username email');

    res.status(201).json({
      success: true,
      message: 'Ticket created successfully',
      ticket
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating ticket',
      error: error.message
    });
  }
});

// Update ticket
router.put('/:id', async (req, res) => {
  try {
    const { title, description, priority, tags, assignedTo } = req.body;

    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check if user has access to this project
    const project = await Project.findOne({
      _id: ticket.project,
      members: req.user.userId
    });

    if (!project) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    if (title !== undefined) ticket.title = title;
    if (description !== undefined) ticket.description = description;
    if (priority !== undefined) ticket.priority = priority;
    if (tags !== undefined) ticket.tags = tags;
    if (assignedTo !== undefined) ticket.assignedTo = assignedTo;

    await ticket.save();
    await ticket.populate('assignedTo', 'username email');

    res.json({
      success: true,
      message: 'Ticket updated successfully',
      ticket
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating ticket',
      error: error.message
    });
  }
});

// Move ticket (drag and drop)
router.put('/:id/move', async (req, res) => {
  try {
    const { columnId, order } = req.body;

    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check if user has access to this project
    const project = await Project.findOne({
      _id: ticket.project,
      members: req.user.userId
    });

    if (!project) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const oldColumnId = ticket.column.toString();
    const newColumnId = columnId.toString();

    // Update ticket's column
    ticket.column = columnId;

    // Set order if provided, otherwise put it at the end
    if (order !== undefined) {
      ticket.order = order;
    } else {
      const highestOrderTicket = await Ticket.findOne({ column: columnId }).sort({ order: -1 });
      ticket.order = highestOrderTicket ? highestOrderTicket.order + 1 : 0;
    }

    await ticket.save();

    // If column changed, reorder tickets in old column
    if (oldColumnId !== newColumnId) {
      const oldColumnTickets = await Ticket.find({
        column: oldColumnId,
        _id: { $ne: ticket._id }
      }).sort({ order: 1 });

      for (let i = 0; i < oldColumnTickets.length; i++) {
        oldColumnTickets[i].order = i;
        await oldColumnTickets[i].save();
      }
    }

    // Reorder tickets in new column
    const newColumnTickets = await Ticket.find({
      column: newColumnId,
      _id: { $ne: ticket._id }
    }).sort({ order: 1 });

    // Adjust order of other tickets in the new column
    for (let i = 0; i < newColumnTickets.length; i++) {
      if (i >= ticket.order) {
        newColumnTickets[i].order = i + 1;
      } else {
        newColumnTickets[i].order = i;
      }
      await newColumnTickets[i].save();
    }

    await ticket.populate('assignedTo', 'username email');

    res.json({
      success: true,
      message: 'Ticket moved successfully',
      ticket
    });
  } catch (error) {
    console.error('Error moving ticket:', error);
    res.status(500).json({
      success: false,
      message: 'Error moving ticket',
      error: error.message
    });
  }
});

// Delete ticket
router.delete('/:id', async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check if user has access to this project
    const project = await Project.findOne({
      _id: ticket.project,
      members: req.user.userId
    });

    if (!project) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    await Ticket.findByIdAndDelete(req.params.id);

    // Reorder remaining tickets in the column
    const remainingTickets = await Ticket.find({ column: ticket.column }).sort({ order: 1 });
    for (let i = 0; i < remainingTickets.length; i++) {
      remainingTickets[i].order = i;
      await remainingTickets[i].save();
    }

    res.json({
      success: true,
      message: 'Ticket deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting ticket',
      error: error.message
    });
  }
});

module.exports = router;
