const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

router.get('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const users = Array.from(db.users.values()).map(user => ({
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            created_at: user.created_at,
            updated_at: user.updated_at
        }));
        
        res.json({
            success: true,
            data: users
        });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.get('/profile', authenticateToken, async (req, res) => {
    try {
        const user = Array.from(db.users.values()).find(u => u.id === req.user.id);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        let userData = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            created_at: user.created_at,
            updated_at: user.updated_at
        };
        
        if (user.role === 'student') {
            const student = Array.from(db.students.values()).find(s => s.user_id === user.id);
            if (student) {
                userData.student_details = {
                    id: student.id,
                    roll_number: student.roll_number,
                    class: student.class,
                    contact_info: student.contact_info
                };
            }
        } else if (user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === user.id);
            if (teacher) {
                userData.teacher_details = {
                    id: teacher.id,
                    department: teacher.department,
                    contact_info: teacher.contact_info
                };
            }
        }
        
        res.json({
            success: true,
            data: userData
        });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.put('/profile', authenticateToken, async (req, res) => {
    try {
        const { name, contact_info } = req.body;
        
        const user = db.users.get(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        if (name) {
            user.name = name;
            user.updated_at = new Date();
            db.users.set(req.user.id, user);
        }
        
        if (contact_info) {
            if (user.role === 'student') {
                const student = Array.from(db.students.values()).find(s => s.user_id === user.id);
                if (student) {
                    student.contact_info = { ...student.contact_info, ...contact_info };
                    student.updated_at = new Date();
                    db.students.set(student.id, student);
                }
            } else if (user.role === 'teacher') {
                const teacher = Array.from(db.teachers.values()).find(t => t.user_id === user.id);
                if (teacher) {
                    teacher.contact_info = { ...teacher.contact_info, ...contact_info };
                    teacher.updated_at = new Date();
                    db.teachers.set(teacher.id, teacher);
                }
            }
        }
        
        res.json({
            success: true,
            message: 'Profile updated successfully'
        });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
