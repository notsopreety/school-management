const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

router.get('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const teachers = Array.from(db.teachers.values()).map(teacher => {
            const user = db.users.get(teacher.user_id);
            return {
                id: teacher.id,
                user_id: teacher.user_id,
                name: user ? user.name : 'Unknown',
                email: user ? user.email : 'Unknown',
                department: teacher.department,
                contact_info: teacher.contact_info,
                created_at: teacher.created_at,
                updated_at: teacher.updated_at
            };
        });
        
        res.json({
            success: true,
            data: teachers
        });
    } catch (error) {
        console.error('Get teachers error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        
        if (req.user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === req.user.id);
            if (!teacher || teacher.id !== id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        } else if (req.user.role === 'student') {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }
        
        const teacher = db.teachers.get(id);
        if (!teacher) {
            return res.status(404).json({
                success: false,
                message: 'Teacher not found'
            });
        }
        
        const user = db.users.get(teacher.user_id);
        
        res.json({
            success: true,
            data: {
                id: teacher.id,
                user_id: teacher.user_id,
                name: user ? user.name : 'Unknown',
                email: user ? user.email : 'Unknown',
                department: teacher.department,
                contact_info: teacher.contact_info,
                created_at: teacher.created_at,
                updated_at: teacher.updated_at
            }
        });
    } catch (error) {
        console.error('Get teacher error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/', authenticateToken, authorizeRoles('admin'), [
    body('user_id').isUUID(),
    body('department').isLength({ min: 1 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }
        
        const { user_id, department, contact_info } = req.body;
        
        const user = db.users.get(user_id);
        if (!user || user.role !== 'teacher') {
            return res.status(400).json({
                success: false,
                message: 'Invalid user or user is not a teacher'
            });
        }
        
        const { v4: uuidv4 } = require('uuid');
        const teacherId = uuidv4();
        
        const newTeacher = {
            id: teacherId,
            user_id,
            department,
            contact_info: contact_info || {},
            created_at: new Date(),
            updated_at: new Date()
        };
        
        db.teachers.set(teacherId, newTeacher);
        
        res.status(201).json({
            success: true,
            message: 'Teacher created successfully',
            data: {
                id: teacherId,
                user_id,
                name: user.name,
                email: user.email,
                department,
                contact_info: contact_info || {}
            }
        });
    } catch (error) {
        console.error('Create teacher error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { department, contact_info } = req.body;
        
        const teacher = db.teachers.get(id);
        if (!teacher) {
            return res.status(404).json({
                success: false,
                message: 'Teacher not found'
            });
        }
        
        if (department) teacher.department = department;
        if (contact_info) teacher.contact_info = { ...teacher.contact_info, ...contact_info };
        teacher.updated_at = new Date();
        
        db.teachers.set(id, teacher);
        
        res.json({
            success: true,
            message: 'Teacher updated successfully'
        });
    } catch (error) {
        console.error('Update teacher error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const teacher = db.teachers.get(id);
        if (!teacher) {
            return res.status(404).json({
                success: false,
                message: 'Teacher not found'
            });
        }
        
        db.teachers.delete(id);
        
        res.json({
            success: true,
            message: 'Teacher deleted successfully'
        });
    } catch (error) {
        console.error('Delete teacher error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
