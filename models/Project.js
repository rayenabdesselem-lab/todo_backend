const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Project name is required'],
    trim: true,
    minlength: [3, 'Project name must be at least 3 characters long']
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  color: {
    type: String,
    default: '#667eea'
  }
}, {
  timestamps: true
});

// Ensure owner is always a member
projectSchema.pre('save', function() {
  if (!this.members.includes(this.owner)) {
    this.members.push(this.owner);
  }
});

module.exports = mongoose.model('Project', projectSchema);
