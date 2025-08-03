const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

router.get('/', authenticateToken, authorizeRoles('admin', 'teacher'), async (req, res) => {
    try {
        const students = Array.from(db.students.values()).map(student => {
            const user = db.users.get(student.user_id);
            return {
                id: student.id,
                user_id: student.user_id,
                name: user ? user.name : 'Unknown',
                email: user ? user.email : 'Unknown',
                roll_number: student.roll_number,
                class: student.class,
                contact_info: student.contact_info,
                created_at: student.created_at,
                updated_at: student.updated_at
            };
        });
        
        res.json({
            success: true,
            data: students
        });
    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        
        if (req.user.role === 'student') {
            const student = Array.from(db.students.values()).find(s => s.user_id === req.user.id);
            if (!student || student.id !== id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }
        
        const student = db.students.get(id);
        if (!student) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }
        
        const user = db.users.get(student.user_id);
        
        res.json({
            success: true,
            data: {
                id: student.id,
                user_id: student.user_id,
                name: user ? user.name : 'Unknown',
                email: user ? user.email : 'Unknown',
                roll_number: student.roll_number,
                class: student.class,
                contact_info: student.contact_info,
                created_at: student.created_at,
                updated_at: student.updated_at
            }
        });
    } catch (error) {
        console.error('Get student error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/', authenticateToken, authorizeRoles('admin'), [
    body('user_id').isUUID(),
    body('roll_number').isLength({ min: 1 }),
    body('class').isLength({ min: 1 })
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
        
        const { user_id, roll_number, class: studentClass, contact_info } = req.body;
        
        const user = db.users.get(user_id);
        if (!user || user.role !== 'student') {
            return res.status(400).json({
                success: false,
                message: 'Invalid user or user is not a student'
            });
        }
        
        const existingStudent = Array.from(db.students.values()).find(s => s.roll_number === roll_number);
        if (existingStudent) {
            return res.status(400).json({
                success: false,
                message: 'Roll number already exists'
            });
        }
        
        const { v4: uuidv4 } = require('uuid');
        const studentId = uuidv4();
        
        const newStudent = {
            id: studentId,
            user_id,
            roll_number,
            class: studentClass,
            contact_info: contact_info || {},
            created_at: new Date(),
            updated_at: new Date()
        };
        
        db.students.set(studentId, newStudent);
        
        res.status(201).json({
            success: true,
            message: 'Student created successfully',
            data: {
                id: studentId,
                user_id,
                name: user.name,
                email: user.email,
                roll_number,
                class: studentClass,
                contact_info: contact_info || {}
            }
        });
    } catch (error) {
        console.error('Create student error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { roll_number, class: studentClass, contact_info } = req.body;
        
        const student = db.students.get(id);
        if (!student) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }
        
        if (roll_number && roll_number !== student.roll_number) {
            const existingStudent = Array.from(db.students.values()).find(s => s.roll_number === roll_number);
            if (existingStudent) {
                return res.status(400).json({
                    success: false,
                    message: 'Roll number already exists'
                });
            }
        }
        
        if (roll_number) student.roll_number = roll_number;
        if (studentClass) student.class = studentClass;
        if (contact_info) student.contact_info = { ...student.contact_info, ...contact_info };
        student.updated_at = new Date();
        
        db.students.set(id, student);
        
        res.json({
            success: true,
            message: 'Student updated successfully'
        });
    } catch (error) {
        console.error('Update student error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const student = db.students.get(id);
        if (!student) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }
        
        db.students.delete(id);
        
        res.json({
            success: true,
            message: 'Student deleted successfully'
        });
    } catch (error) {
        console.error('Delete student error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
