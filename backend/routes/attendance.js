const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
    try {
        let attendance = Array.from(db.attendance.values());
        
        if (req.user.role === 'student') {
            const student = Array.from(db.students.values()).find(s => s.user_id === req.user.id);
            if (student) {
                attendance = attendance.filter(a => a.student_id === student.id);
            } else {
                attendance = [];
            }
        }
        
        const attendanceWithStudent = attendance.map(record => {
            const student = db.students.get(record.student_id);
            const studentUser = student ? db.users.get(student.user_id) : null;
            
            return {
                id: record.id,
                student_id: record.student_id,
                student_name: studentUser ? studentUser.name : 'Unknown',
                roll_number: student ? student.roll_number : 'Unknown',
                date: record.date,
                status: record.status,
                created_at: record.created_at,
                updated_at: record.updated_at
            };
        });
        
        res.json({
            success: true,
            data: attendanceWithStudent
        });
    } catch (error) {
        console.error('Get attendance error:', error);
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
        
        const attendance = Array.from(db.attendance.values()).filter(a => a.student_id === studentId);
        const student = db.students.get(studentId);
        const studentUser = student ? db.users.get(student.user_id) : null;
        
        const attendanceWithStudent = attendance.map(record => ({
            id: record.id,
            student_id: record.student_id,
            student_name: studentUser ? studentUser.name : 'Unknown',
            roll_number: student ? student.roll_number : 'Unknown',
            date: record.date,
            status: record.status,
            created_at: record.created_at,
            updated_at: record.updated_at
        }));
        
        res.json({
            success: true,
            data: attendanceWithStudent
        });
    } catch (error) {
        console.error('Get student attendance error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.get('/date/:date', authenticateToken, authorizeRoles('admin', 'teacher'), async (req, res) => {
    try {
        const { date } = req.params;
        
        const attendance = Array.from(db.attendance.values()).filter(a => a.date === date);
        
        const attendanceWithStudent = attendance.map(record => {
            const student = db.students.get(record.student_id);
            const studentUser = student ? db.users.get(student.user_id) : null;
            
            return {
                id: record.id,
                student_id: record.student_id,
                student_name: studentUser ? studentUser.name : 'Unknown',
                roll_number: student ? student.roll_number : 'Unknown',
                date: record.date,
                status: record.status,
                created_at: record.created_at,
                updated_at: record.updated_at
            };
        });
        
        res.json({
            success: true,
            data: attendanceWithStudent
        });
    } catch (error) {
        console.error('Get attendance by date error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/', authenticateToken, authorizeRoles('admin', 'teacher'), [
    body('student_id').isUUID(),
    body('date').isDate(),
    body('status').isIn(['present', 'absent', 'late'])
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
        
        const { student_id, date, status } = req.body;
        
        const student = db.students.get(student_id);
        if (!student) {
            return res.status(400).json({
                success: false,
                message: 'Student not found'
            });
        }
        
        const existingRecord = Array.from(db.attendance.values()).find(
            a => a.student_id === student_id && a.date === date
        );
        
        if (existingRecord) {
            existingRecord.status = status;
            existingRecord.updated_at = new Date();
            db.attendance.set(existingRecord.id, existingRecord);
            
            return res.json({
                success: true,
                message: 'Attendance updated successfully',
                data: existingRecord
            });
        }
        
        const { v4: uuidv4 } = require('uuid');
        const attendanceId = uuidv4();
        
        const newAttendance = {
            id: attendanceId,
            student_id,
            date,
            status,
            created_at: new Date(),
            updated_at: new Date()
        };
        
        db.attendance.set(attendanceId, newAttendance);
        
        res.status(201).json({
            success: true,
            message: 'Attendance recorded successfully',
            data: newAttendance
        });
    } catch (error) {
        console.error('Create attendance error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/bulk', authenticateToken, authorizeRoles('admin', 'teacher'), [
    body('date').isDate(),
    body('attendance').isArray(),
    body('attendance.*.student_id').isUUID(),
    body('attendance.*.status').isIn(['present', 'absent', 'late'])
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
        
        const { date, attendance } = req.body;
        const results = [];
        
        for (const record of attendance) {
            const { student_id, status } = record;
            
            const student = db.students.get(student_id);
            if (!student) {
                continue;
            }
            
            const existingRecord = Array.from(db.attendance.values()).find(
                a => a.student_id === student_id && a.date === date
            );
            
            if (existingRecord) {
                existingRecord.status = status;
                existingRecord.updated_at = new Date();
                db.attendance.set(existingRecord.id, existingRecord);
                results.push(existingRecord);
            } else {
                const { v4: uuidv4 } = require('uuid');
                const attendanceId = uuidv4();
                
                const newAttendance = {
                    id: attendanceId,
                    student_id,
                    date,
                    status,
                    created_at: new Date(),
                    updated_at: new Date()
                };
                
                db.attendance.set(attendanceId, newAttendance);
                results.push(newAttendance);
            }
        }
        
        res.json({
            success: true,
            message: 'Bulk attendance updated successfully',
            data: results
        });
    } catch (error) {
        console.error('Bulk attendance error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const attendance = db.attendance.get(id);
        if (!attendance) {
            return res.status(404).json({
                success: false,
                message: 'Attendance record not found'
            });
        }
        
        db.attendance.delete(id);
        
        res.json({
            success: true,
            message: 'Attendance record deleted successfully'
        });
    } catch (error) {
        console.error('Delete attendance error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
