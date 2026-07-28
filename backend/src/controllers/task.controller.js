import prisma from '../database/connection.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { emitToCouple } from '../socket/socket.js';
import logger from '../utils/logger.js';

export const getTasks = async (req, res, next) => {
  try {
    const relationshipId = req.user.relationshipId;
    if (!relationshipId) {
      return sendError(res, 'You must be in a relationship to access tasks.', 400);
    }

    const tasks = await prisma.task.findMany({
      where: { 
        relationshipId, 
        archived: false 
      },
      orderBy: [
        { dueDate: 'asc' },
        { createdAt: 'desc' }
      ]
    });
    
    return sendSuccess(res, 'Tasks fetched successfully.', { tasks });
  } catch (error) {
    next(error);
  }
};

export const createTask = async (req, res, next) => {
  try {
    const relationshipId = req.user.relationshipId;
    const { title, description, assignedTo, dueDate, priority, listName, checklist } = req.body;

    if (!title) {
      return sendError(res, 'Task title is required.', 400);
    }

    // Compute progress
    let progress = 0;
    if (checklist && checklist.length > 0) {
      const completedCount = checklist.filter(item => item.completed).length;
      progress = Math.round((completedCount / checklist.length) * 100);
    }

    const task = await prisma.task.create({
      data: {
        relationshipId,
        createdById: req.user.id,
        title,
        description: description || '',
        assignedTo: assignedTo || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        priority: priority || 'medium',
        listName: listName || 'Personal',
        checklist: checklist || [],
        progress,
        completed: false,
      }
    });

    emitToCouple(relationshipId, 'task_created', { task });
    return sendSuccess(res, 'Task created successfully.', { task }, 201);
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    let task = await prisma.task.findUnique({ where: { id } });

    if (!task) {
      return sendError(res, 'Task not found.', 404);
    }

    if (task.relationshipId !== req.user.relationshipId) {
      return sendError(res, 'Unauthorized.', 403);
    }

    const allowedUpdates = [
      'title', 'description', 'assignedTo', 'dueDate', 'priority', 
      'listName', 'checklist', 'completed', 'archived'
    ];

    const updates = {};
    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) {
        if (key === 'dueDate') {
           updates[key] = req.body[key] ? new Date(req.body[key]) : null;
        } else {
           updates[key] = req.body[key];
        }
      }
    }

    // Recompute progress
    const updatedChecklist = updates.checklist || task.checklist;
    const isCompleted = updates.completed !== undefined ? updates.completed : task.completed;
    
    if (updatedChecklist && Array.isArray(updatedChecklist) && updatedChecklist.length > 0) {
      const completedCount = updatedChecklist.filter(item => item.completed).length;
      updates.progress = Math.round((completedCount / updatedChecklist.length) * 100);
    } else {
      updates.progress = isCompleted ? 100 : 0;
    }

    task = await prisma.task.update({
      where: { id },
      data: updates
    });

    emitToCouple(req.user.relationshipId, 'task_updated', { task });
    return sendSuccess(res, 'Task updated successfully.', { task });
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const task = await prisma.task.findUnique({ where: { id } });

    if (!task) {
      return sendError(res, 'Task not found.', 404);
    }

    if (task.relationshipId !== req.user.relationshipId) {
      return sendError(res, 'Unauthorized.', 403);
    }

    await prisma.task.delete({ where: { id } });

    emitToCouple(req.user.relationshipId, 'task_deleted', { taskId: id });
    return sendSuccess(res, 'Task deleted successfully.');
  } catch (error) {
    next(error);
  }
};
