import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import type { Identifier } from 'react-admin';
import { apiRequest } from '../providers/http';

export interface QuestionDraft {
  text: string;
  answers: string[];
  correct_answer: string;
  explanation: string;
  source_quote: string;
}

export function QuestionDraftDialog({ quizId, onClose, onUse }: {
  quizId: Identifier;
  onClose: () => void;
  onUse: (draft: QuestionDraft) => void;
}) {
  const [source, setSource] = useState('');
  const [draft, setDraft] = useState<QuestionDraft>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function generate() {
    setBusy(true);
    setError('');
    setDraft(undefined);
    try {
      setDraft(await apiRequest<QuestionDraft>(`/quiz/${encodeURIComponent(String(quizId))}/question-draft`, {
        method: 'POST',
        body: JSON.stringify({ source }),
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось создать черновик');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Черновик вопроса с ИИ</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField autoFocus fullWidth multiline minRows={4} label="Проверенные факты о животном"
            helperText="Текст будет отправлен в OpenAI. Используйте справочные материалы о животном."
            value={source} disabled={busy} slotProps={{ htmlInput: { maxLength: 4000 } }}
            onChange={(event) => { setSource(event.target.value); setDraft(undefined); setError(''); }} />
          {error && <Alert severity="error">{error}</Alert>}
          {draft && (
            <Stack spacing={1}>
              <Typography variant="h6">{draft.text}</Typography>
              {draft.answers.map(answer => <Typography key={answer} color={answer === draft.correct_answer ? 'success.main' : 'text.primary'}>
                {answer}{answer === draft.correct_answer ? ' (верный ответ)' : ''}
              </Typography>)}
              <Typography>{draft.explanation}</Typography>
              <Alert severity="info" icon={false}>Фрагмент источника «{draft.source_quote}»</Alert>
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button type="button" onClick={onClose}>Закрыть</Button>
        <Button type="button" disabled={busy || source.trim().length < 30} onClick={() => void generate()}>
          {busy ? 'Составляем…' : draft ? 'Составить заново' : 'Составить вопрос'}
        </Button>
        {draft && <Button type="button" variant="contained" onClick={() => onUse(draft)}>Открыть в редакторе</Button>}
      </DialogActions>
    </Dialog>
  );
}
