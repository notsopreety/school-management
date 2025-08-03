const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

router.post('/login', [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 })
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
        
        const { email, password } = req.body;
        
        const user = Array.from(db.users.values()).find(u => u.email === email);
        
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }
        
        const isPasswordValid = await bcrypt.compare(password, user.password);
        
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }
        
        const token = jwt.sign(
            { 
                userId: user.id,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
        );
        
        let userData = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role
        };
        
        if (user.role === 'student') {
            const student = Array.from(db.students.values()).find(s => s.user_id === user.id);
            if (student) {
                userData.student_id = student.id;
                userData.roll_number = student.roll_number;
                userData.class = student.class;
                userData.contact_info = student.contact_info;
            }
        } else if (user.role === 'teacher') {
            const teacher = Array.from(db.teachers.values()).find(t => t.user_id === user.id);
            if (teacher) {
                userData.teacher_id = teacher.id;
                userData.department = teacher.department;
                userData.contact_info = teacher.contact_info;
            }
        }
        
        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: userData
        });
        
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

router.post('/register', [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('name').isLength({ min: 2 }),
    body('role').isIn(['admin', 'teacher', 'student'])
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
        
        const { email, password, name, role } = req.body;
        
        const existingUser = Array.from(db.users.values()).find(u => u.email === email);
        
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User with this email already exists'
            });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const { v4: uuidv4 } = require('uuid');
        const userId = uuidv4();
        
        const newUser = {
            id: userId,
            email,
            password: hashedPassword,
            name,
            role,
            created_at: new Date(),
            updated_at: new Date()
        };
        
        db.users.set(userId, newUser);
        
        res.status(201).json({
            success: true,
            message: 'User created successfully',
            user: {
                id: userId,
                email,
                name,
                role
            }
        });
        
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
