const { Pool } = require('pg');
require('dotenv').config();

class InMemoryDatabase {
    constructor() {
        this.users = new Map();
        this.students = new Map();
        this.teachers = new Map();
        this.assignments = new Map();
        this.results = new Map();
        this.attendance = new Map();
        this.financials = new Map();
        
        this.initSampleData();
    }
    
    initSampleData() {
        const bcrypt = require('bcryptjs');
        const { v4: uuidv4 } = require('uuid');
        
        const adminId = uuidv4();
        const teacher1Id = uuidv4();
        const teacher2Id = uuidv4();
        const student1Id = uuidv4();
        const student2Id = uuidv4();
        
        this.users.set(adminId, {
            id: adminId,
            role: 'admin',
            email: 'admin@school.edu',
            password: bcrypt.hashSync('admin123', 10),
            name: 'School Administrator',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.users.set(teacher1Id, {
            id: teacher1Id,
            role: 'teacher',
            email: 'teacher1@school.edu',
            password: bcrypt.hashSync('teacher123', 10),
            name: 'John Smith',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.users.set(teacher2Id, {
            id: teacher2Id,
            role: 'teacher',
            email: 'teacher2@school.edu',
            password: bcrypt.hashSync('teacher123', 10),
            name: 'Sarah Johnson',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.users.set(student1Id, {
            id: student1Id,
            role: 'student',
            email: 'student1@school.edu',
            password: bcrypt.hashSync('student123', 10),
            name: 'Alice Brown',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.users.set(student2Id, {
            id: student2Id,
            role: 'student',
            email: 'student2@school.edu',
            password: bcrypt.hashSync('student123', 10),
            name: 'Bob Wilson',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        const teacherId1 = uuidv4();
        const teacherId2 = uuidv4();
        
        this.teachers.set(teacherId1, {
            id: teacherId1,
            user_id: teacher1Id,
            department: 'Mathematics',
            contact_info: { phone: '555-0101', address: '123 Teacher St' },
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.teachers.set(teacherId2, {
            id: teacherId2,
            user_id: teacher2Id,
            department: 'Science',
            contact_info: { phone: '555-0102', address: '456 Teacher Ave' },
            created_at: new Date(),
            updated_at: new Date()
        });
        
        const studentId1 = uuidv4();
        const studentId2 = uuidv4();
        
        this.students.set(studentId1, {
            id: studentId1,
            user_id: student1Id,
            roll_number: 'STU001',
            class: 'Grade 10A',
            contact_info: { phone: '555-0201', address: '789 Student Rd', parent_phone: '555-0301' },
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.students.set(studentId2, {
            id: studentId2,
            user_id: student2Id,
            roll_number: 'STU002',
            class: 'Grade 10B',
            contact_info: { phone: '555-0202', address: '321 Student Blvd', parent_phone: '555-0302' },
            created_at: new Date(),
            updated_at: new Date()
        });
        
        const assignmentId1 = uuidv4();
        const assignmentId2 = uuidv4();
        
        this.assignments.set(assignmentId1, {
            id: assignmentId1,
            teacher_id: teacherId1,
            title: 'Algebra Homework',
            description: 'Complete exercises 1-20 from chapter 5',
            due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            file_url: null,
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.assignments.set(assignmentId2, {
            id: assignmentId2,
            teacher_id: teacherId2,
            title: 'Science Lab Report',
            description: 'Write a report on the chemistry experiment',
            due_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            file_url: null,
            created_at: new Date(),
            updated_at: new Date()
        });
        
        const resultId1 = uuidv4();
        const resultId2 = uuidv4();
        
        this.results.set(resultId1, {
            id: resultId1,
            student_id: studentId1,
            subject: 'Mathematics',
            marks: 85,
            grade: 'A',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.results.set(resultId2, {
            id: resultId2,
            student_id: studentId1,
            subject: 'Science',
            marks: 92,
            grade: 'A+',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        const attendanceId1 = uuidv4();
        const attendanceId2 = uuidv4();
        
        this.attendance.set(attendanceId1, {
            id: attendanceId1,
            student_id: studentId1,
            date: new Date().toISOString().split('T')[0],
            status: 'present',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.attendance.set(attendanceId2, {
            id: attendanceId2,
            student_id: studentId2,
            date: new Date().toISOString().split('T')[0],
            status: 'present',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        const financialId1 = uuidv4();
        const financialId2 = uuidv4();
        
        this.financials.set(financialId1, {
            id: financialId1,
            student_id: studentId1,
            amount_due: 1500.00,
            amount_paid: 1500.00,
            payment_date: new Date(),
            status: 'paid',
            created_at: new Date(),
            updated_at: new Date()
        });
        
        this.financials.set(financialId2, {
            id: financialId2,
            student_id: studentId2,
            amount_due: 1500.00,
            amount_paid: 750.00,
            payment_date: null,
            status: 'pending',
            created_at: new Date(),
            updated_at: new Date()
        });
    }
    
    async query(text, params = []) {
        return { rows: [] };
    }
}

const db = new InMemoryDatabase();

module.exports = db;
