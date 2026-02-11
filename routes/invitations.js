const express = require('express');
const Invitation = require('../models/Invitation');
const Project = require('../models/Project');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Get all invitations for current user
router.get('/my-invitations', async (req, res) => {
  try {
    const invitations = await Invitation.find({
      invitee: req.user.userId,
      status: 'pending'
    })
      .populate('project', 'name description')
      .populate('inviter', 'username email');

    res.json({
      success: true,
      invitations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching invitations',
      error: error.message
    });
  }
});

// Send invitation
router.post('/', async (req, res) => {
  try {
    const { projectId, inviteeEmail } = req.body;

    // Check if project exists and user is a member
    const project = await Project.findOne({
      _id: projectId,
      members: req.user.userId
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      });
    }

    // Find invitee by email
    const invitee = await User.findOne({ email: inviteeEmail });

    if (!invitee) {
      return res.status(404).json({
        success: false,
        message: 'User with this email not found'
      });
    }

    // Check if invitee is already a member
    if (project.members.includes(invitee._id)) {
      return res.status(400).json({
        success: false,
        message: 'User is already a member of this project'
      });
    }

    // Check if invitation already exists
    const existingInvitation = await Invitation.findOne({
      project: projectId,
      invitee: invitee._id,
      status: 'pending'
    });

    if (existingInvitation) {
      return res.status(400).json({
        success: false,
        message: 'Invitation already sent to this user'
      });
    }

    const invitation = new Invitation({
      project: projectId,
      inviter: req.user.userId,
      invitee: invitee._id
    });

    await invitation.save();
    await invitation.populate('project', 'name description');
    await invitation.populate('inviter', 'username email');
    await invitation.populate('invitee', 'username email');

    res.status(201).json({
      success: true,
      message: 'Invitation sent successfully',
      invitation
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error sending invitation',
      error: error.message
    });
  }
});

// Accept invitation
router.put('/:id/accept', async (req, res) => {
  try {
    const invitation = await Invitation.findOne({
      _id: req.params.id,
      invitee: req.user.userId,
      status: 'pending'
    });

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: 'Invitation not found'
      });
    }

    // Add user to project members
    await Project.findByIdAndUpdate(invitation.project, {
      $addToSet: { members: req.user.userId }
    });

    // Update invitation status
    invitation.status = 'accepted';
    await invitation.save();

    res.json({
      success: true,
      message: 'Invitation accepted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error accepting invitation',
      error: error.message
    });
  }
});

// Reject invitation
router.put('/:id/reject', async (req, res) => {
  try {
    const invitation = await Invitation.findOne({
      _id: req.params.id,
      invitee: req.user.userId,
      status: 'pending'
    });

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: 'Invitation not found'
      });
    }

    invitation.status = 'rejected';
    await invitation.save();

    res.json({
      success: true,
      message: 'Invitation rejected'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error rejecting invitation',
      error: error.message
    });
  }
});

// Get project members
router.get('/project/:projectId/members', async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      members: req.user.userId
    }).populate('members', 'username email');

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      });
    }

    res.json({
      success: true,
      members: project.members
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching project members',
      error: error.message
    });
  }
});

module.exports = router;
