const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
    try {
        let assignments = Array.from(db.assignments.values());
        
        if (req.user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === req.user.id);
            if (teacher) {
                assignments = assignments.filter(a => a.teacher_id === teacher.id);
            } else {
                assignments = [];
            }
        }
        
        const assignmentsWithTeacher = assignments.map(assignment => {
            const teacher = db.teachers.get(assignment.teacher_id);
            const teacherUser = teacher ? db.users.get(teacher.user_id) : null;
            
            return {
                id: assignment.id,
                teacher_id: assignment.teacher_id,
                teacher_name: teacherUser ? teacherUser.name : 'Unknown',
                title: assignment.title,
                description: assignment.description,
                due_date: assignment.due_date,
                file_url: assignment.file_url,
                created_at: assignment.created_at,
                updated_at: assignment.updated_at
            };
        });
        
        res.json({
            success: true,
            data: assignmentsWithTeacher
        });
    } catch (error) {
        console.error('Get assignments error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        
        const assignment = db.assignments.get(id);
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
        }
        
        if (req.user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === req.user.id);
            if (!teacher || assignment.teacher_id !== teacher.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }
        
        const teacher = db.teachers.get(assignment.teacher_id);
        const teacherUser = teacher ? db.users.get(teacher.user_id) : null;
        
        res.json({
            success: true,
            data: {
                id: assignment.id,
                teacher_id: assignment.teacher_id,
                teacher_name: teacherUser ? teacherUser.name : 'Unknown',
                title: assignment.title,
                description: assignment.description,
                due_date: assignment.due_date,
                file_url: assignment.file_url,
                created_at: assignment.created_at,
                updated_at: assignment.updated_at
            }
        });
    } catch (error) {
        console.error('Get assignment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/', authenticateToken, authorizeRoles('teacher', 'admin'), [
    body('title').isLength({ min: 1 }),
    body('description').optional(),
    body('due_date').optional().isISO8601()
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
        
        const { title, description, due_date, file_url } = req.body;
        
        let teacherId;
        if (req.user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === req.user.id);
            if (!teacher) {
                return res.status(400).json({
                    success: false,
                    message: 'Teacher profile not found'
                });
            }
            teacherId = teacher.id;
        } else {
            teacherId = req.body.teacher_id;
            if (!teacherId || !db.teachers.get(teacherId)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid teacher_id required'
                });
            }
        }
        
        const { v4: uuidv4 } = require('uuid');
        const assignmentId = uuidv4();
        
        const newAssignment = {
            id: assignmentId,
            teacher_id: teacherId,
            title,
            description: description || '',
            due_date: due_date ? new Date(due_date) : null,
            file_url: file_url || null,
            created_at: new Date(),
            updated_at: new Date()
        };
        
        db.assignments.set(assignmentId, newAssignment);
        
        res.status(201).json({
            success: true,
            message: 'Assignment created successfully',
            data: newAssignment
        });
    } catch (error) {
        console.error('Create assignment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.put('/:id', authenticateToken, authorizeRoles('teacher', 'admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, due_date, file_url } = req.body;
        
        const assignment = db.assignments.get(id);
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
        }
        
        if (req.user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === req.user.id);
            if (!teacher || assignment.teacher_id !== teacher.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }
        
        if (title) assignment.title = title;
        if (description !== undefined) assignment.description = description;
        if (due_date !== undefined) assignment.due_date = due_date ? new Date(due_date) : null;
        if (file_url !== undefined) assignment.file_url = file_url;
        assignment.updated_at = new Date();
        
        db.assignments.set(id, assignment);
        
        res.json({
            success: true,
            message: 'Assignment updated successfully'
        });
    } catch (error) {
        console.error('Update assignment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.delete('/:id', authenticateToken, authorizeRoles('teacher', 'admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const assignment = db.assignments.get(id);
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
        }
        
        if (req.user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === req.user.id);
            if (!teacher || assignment.teacher_id !== teacher.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }
        
        db.assignments.delete(id);
        
        res.json({
            success: true,
            message: 'Assignment deleted successfully'
        });
    } catch (error) {
        console.error('Delete assignment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
