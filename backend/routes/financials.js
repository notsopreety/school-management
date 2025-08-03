const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
    try {
        let financials = Array.from(db.financials.values());
        
        if (req.user.role === 'student') {
            const student = Array.from(db.students.values()).find(s => s.user_id === req.user.id);
            if (student) {
                financials = financials.filter(f => f.student_id === student.id);
            } else {
                financials = [];
            }
        }
        
        const financialsWithStudent = financials.map(record => {
            const student = db.students.get(record.student_id);
            const studentUser = student ? db.users.get(student.user_id) : null;
            
            return {
                id: record.id,
                student_id: record.student_id,
                student_name: studentUser ? studentUser.name : 'Unknown',
                roll_number: student ? student.roll_number : 'Unknown',
                amount_due: parseFloat(record.amount_due),
                amount_paid: parseFloat(record.amount_paid),
                balance: parseFloat(record.amount_due) - parseFloat(record.amount_paid),
                payment_date: record.payment_date,
                status: record.status,
                created_at: record.created_at,
                updated_at: record.updated_at
            };
        });
        
        res.json({
            success: true,
            data: financialsWithStudent
        });
    } catch (error) {
        console.error('Get financials error:', error);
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
        
        const financials = Array.from(db.financials.values()).filter(f => f.student_id === studentId);
        const student = db.students.get(studentId);
        const studentUser = student ? db.users.get(student.user_id) : null;
        
        const financialsWithStudent = financials.map(record => ({
            id: record.id,
            student_id: record.student_id,
            student_name: studentUser ? studentUser.name : 'Unknown',
            roll_number: student ? student.roll_number : 'Unknown',
            amount_due: parseFloat(record.amount_due),
            amount_paid: parseFloat(record.amount_paid),
            balance: parseFloat(record.amount_due) - parseFloat(record.amount_paid),
            payment_date: record.payment_date,
            status: record.status,
            created_at: record.created_at,
            updated_at: record.updated_at
        }));
        
        res.json({
            success: true,
            data: financialsWithStudent
        });
    } catch (error) {
        console.error('Get student financials error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/', authenticateToken, authorizeRoles('admin'), [
    body('student_id').isUUID(),
    body('amount_due').isDecimal({ decimal_digits: '0,2' }),
    body('amount_paid').optional().isDecimal({ decimal_digits: '0,2' }),
    body('status').optional().isIn(['pending', 'paid', 'overdue'])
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
        
        const { student_id, amount_due, amount_paid = 0, payment_date, status = 'pending' } = req.body;
        
        const student = db.students.get(student_id);
        if (!student) {
            return res.status(400).json({
                success: false,
                message: 'Student not found'
            });
        }
        
        const { v4: uuidv4 } = require('uuid');
        const financialId = uuidv4();
        
        const newFinancial = {
            id: financialId,
            student_id,
            amount_due: parseFloat(amount_due),
            amount_paid: parseFloat(amount_paid),
            payment_date: payment_date ? new Date(payment_date) : null,
            status,
            created_at: new Date(),
            updated_at: new Date()
        };
        
        db.financials.set(financialId, newFinancial);
        
        res.status(201).json({
            success: true,
            message: 'Financial record created successfully',
            data: newFinancial
        });
    } catch (error) {
        console.error('Create financial error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { amount_due, amount_paid, payment_date, status } = req.body;
        
        const financial = db.financials.get(id);
        if (!financial) {
            return res.status(404).json({
                success: false,
                message: 'Financial record not found'
            });
        }
        
        if (amount_due !== undefined) financial.amount_due = parseFloat(amount_due);
        if (amount_paid !== undefined) financial.amount_paid = parseFloat(amount_paid);
        if (payment_date !== undefined) financial.payment_date = payment_date ? new Date(payment_date) : null;
        if (status) financial.status = status;
        financial.updated_at = new Date();
        
        const balance = financial.amount_due - financial.amount_paid;
        if (balance <= 0) {
            financial.status = 'paid';
            if (!financial.payment_date) {
                financial.payment_date = new Date();
            }
        } else if (balance > 0 && financial.status === 'paid') {
            financial.status = 'pending';
        }
        
        db.financials.set(id, financial);
        
        res.json({
            success: true,
            message: 'Financial record updated successfully'
        });
    } catch (error) {
        console.error('Update financial error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/:id/payment', authenticateToken, authorizeRoles('admin'), [
    body('amount').isDecimal({ decimal_digits: '0,2' })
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
        
        const { id } = req.params;
        const { amount } = req.body;
        
        const financial = db.financials.get(id);
        if (!financial) {
            return res.status(404).json({
                success: false,
                message: 'Financial record not found'
            });
        }
        
        financial.amount_paid = parseFloat(financial.amount_paid) + parseFloat(amount);
        financial.payment_date = new Date();
        financial.updated_at = new Date();
        
        const balance = financial.amount_due - financial.amount_paid;
        if (balance <= 0) {
            financial.status = 'paid';
        } else {
            financial.status = 'pending';
        }
        
        db.financials.set(id, financial);
        
        res.json({
            success: true,
            message: 'Payment recorded successfully',
            data: {
                amount_paid: financial.amount_paid,
                balance: balance,
                status: financial.status
            }
        });
    } catch (error) {
        console.error('Record payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.get('/summary', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const financials = Array.from(db.financials.values());
        
        const summary = {
            total_due: 0,
            total_paid: 0,
            total_pending: 0,
            total_overdue: 0,
            paid_count: 0,
            pending_count: 0,
            overdue_count: 0
        };
        
        financials.forEach(record => {
            summary.total_due += parseFloat(record.amount_due);
            summary.total_paid += parseFloat(record.amount_paid);
            
            if (record.status === 'paid') {
                summary.paid_count++;
            } else if (record.status === 'pending') {
                summary.pending_count++;
                summary.total_pending += parseFloat(record.amount_due) - parseFloat(record.amount_paid);
            } else if (record.status === 'overdue') {
                summary.overdue_count++;
                summary.total_overdue += parseFloat(record.amount_due) - parseFloat(record.amount_paid);
            }
        });
        
        res.json({
            success: true,
            data: summary
        });
    } catch (error) {
        console.error('Get financial summary error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const financial = db.financials.get(id);
        if (!financial) {
            return res.status(404).json({
                success: false,
                message: 'Financial record not found'
            });
        }
        
        db.financials.delete(id);
        
        res.json({
            success: true,
            message: 'Financial record deleted successfully'
        });
    } catch (error) {
        console.error('Delete financial error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
