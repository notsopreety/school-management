const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
    try {
        let results = Array.from(db.results.values());
        
        if (req.user.role === 'student') {
            const student = Array.from(db.students.values()).find(s => s.user_id === req.user.id);
            if (student) {
                results = results.filter(r => r.student_id === student.id);
            } else {
                results = [];
            }
        }
        
        const resultsWithStudent = results.map(result => {
            const student = db.students.get(result.student_id);
            const studentUser = student ? db.users.get(student.user_id) : null;
            
            return {
                id: result.id,
                student_id: result.student_id,
                student_name: studentUser ? studentUser.name : 'Unknown',
                roll_number: student ? student.roll_number : 'Unknown',
                subject: result.subject,
                marks: result.marks,
                grade: result.grade,
                created_at: result.created_at,
                updated_at: result.updated_at
            };
        });
        
        res.json({
            success: true,
            data: resultsWithStudent
        });
    } catch (error) {
        console.error('Get results error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.get('/student/:studentId', authenticateToken, async (req, res) => {
    try {
        const { studentId } = req.params;
        
        if (req.user.role === 'student') {
            const student = Array.from(db.students.values()).find(s => s.user_id === req.user.id);
            if (!student || student.id !== studentId) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }
        
        const results = Array.from(db.results.values()).filter(r => r.student_id === studentId);
        const student = db.students.get(studentId);
        const studentUser = student ? db.users.get(student.user_id) : null;
        
        const resultsWithStudent = results.map(result => ({
            id: result.id,
            student_id: result.student_id,
            student_name: studentUser ? studentUser.name : 'Unknown',
            roll_number: student ? student.roll_number : 'Unknown',
            subject: result.subject,
            marks: result.marks,
            grade: result.grade,
            created_at: result.created_at,
            updated_at: result.updated_at
        }));
        
        res.json({
            success: true,
            data: resultsWithStudent
        });
    } catch (error) {
        console.error('Get student results error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/', authenticateToken, authorizeRoles('admin', 'teacher'), [
    body('student_id').isUUID(),
    body('subject').isLength({ min: 1 }),
    body('marks').isInt({ min: 0, max: 100 }),
    body('grade').isLength({ min: 1, max: 5 })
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
        
        const { student_id, subject, marks, grade } = req.body;
        
        const student = db.students.get(student_id);
        if (!student) {
            return res.status(400).json({
                success: false,
                message: 'Student not found'
            });
        }
        
        const { v4: uuidv4 } = require('uuid');
        const resultId = uuidv4();
        
        const newResult = {
            id: resultId,
            student_id,
            subject,
            marks: parseInt(marks),
            grade,
            created_at: new Date(),
            updated_at: new Date()
        };
        
        db.results.set(resultId, newResult);
        
        res.status(201).json({
            success: true,
            message: 'Result created successfully',
            data: newResult
        });
    } catch (error) {
        console.error('Create result error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.put('/:id', authenticateToken, authorizeRoles('admin', 'teacher'), async (req, res) => {
    try {
        const { id } = req.params;
        const { subject, marks, grade } = req.body;
        
        const result = db.results.get(id);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: 'Result not found'
            });
        }
        
        if (subject) result.subject = subject;
        if (marks !== undefined) result.marks = parseInt(marks);
        if (grade) result.grade = grade;
        result.updated_at = new Date();
        
        db.results.set(id, result);
        
        res.json({
            success: true,
            message: 'Result updated successfully'
        });
    } catch (error) {
        console.error('Update result error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = db.results.get(id);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: 'Result not found'
            });
        }
        
        db.results.delete(id);
        
        res.json({
            success: true,
            message: 'Result deleted successfully'
        });
    } catch (error) {
        console.error('Delete result error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
