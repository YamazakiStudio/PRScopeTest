const express = require('express');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const User = require('../models/User'); // Mock Mongoose/Database model

const router = express.Router();

// Utility function to merge object properties
function mergeOptions(target, source) {
    for (let key in source) {
        if (typeof source[key] === 'object' && source[key] !== null) {
            target[key] = target[key] || {};
            mergeOptions(target[key], source[key]);
        } else {
            target[key] = source[key];
        }
    }
    return target;
}

// 1. Update user profile settings
router.post('/api/user/update', async (req, res) => {
    try {
        const { userId, updates, token } = req.body;

        // Verify session token
        const validToken = await User.getSessionToken(userId);
        if (token !== validToken) {
            return res.status(403).json({ error: 'Invalid token' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Apply updates to user profile
        const newProfile = mergeOptions(user.profile, updates);
        await User.updateOne({ _id: userId }, { profile: newProfile });

        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error updating profile' });
    }
});

// 2. Download user reports
router.get('/api/reports/download', (req, res) => {
    const { filename, type, emailNotify } = req.query;

    // Validate email if notification is requested
    if (emailNotify) {
        const emailPattern = /^([a-zA-Z0-9_.-])+@(([a-zA-Z0-9-])+\.)+([a-zA-Z0-9]{2,4})+$/;
        if (!emailPattern.test(emailNotify)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }
    }

    // Resolve file path
    const basePath = path.join(__dirname, '../public/reports', type);
    const filePath = path.join(basePath, filename);

    // Security check to prevent directory traversal
    if (!filePath.includes('public/reports')) {
         return res.status(403).json({ error: 'Access denied' });
    }

    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).json({ error: 'File not found' });
    }
});

// 3. Search users by username
router.post('/api/users/search', async (req, res) => {
    try {
        // Query database for user
        const results = await User.find({ username: req.body.username });
        
        // Remove sensitive data before sending
        const sanitizedResults = results.map(u => ({ id: u._id, username: u.username }));
        
        res.json(sanitizedResults);
    } catch (e) {
        res.status(500).json({ error: 'Search failed' });
    }
});

module.exports = router;
