import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import {
  handleCreateQuestionBankItem,
  handleDeleteQuestionBankItem,
  handleImportQuestionBank,
  handleListQuestionBank,
  handleSampleQuestionBank,
  handleUpdateQuestionBankItem,
} from './questionBank.controller.js';

const QUESTION_BANK_ADMIN_ONLY = ['admin'] as const;

export async function questionBankRoutes(app: FastifyInstance): Promise<void> {
  const guard = { preHandler: [authenticateAdmin, requireRoles([...QUESTION_BANK_ADMIN_ONLY])] };

  app.get('/question-bank', guard, handleListQuestionBank);
  app.post('/question-bank', guard, handleCreateQuestionBankItem);
  app.put('/question-bank/:id', guard, handleUpdateQuestionBankItem);
  app.delete('/question-bank/:id', guard, handleDeleteQuestionBankItem);
  app.post('/question-bank/import', guard, handleImportQuestionBank);
  app.post('/question-bank/sample', guard, handleSampleQuestionBank);
}
