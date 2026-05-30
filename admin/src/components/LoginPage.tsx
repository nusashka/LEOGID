import { FormEvent, useState } from 'react';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useLogin, useNotify } from 'react-admin';

export function LoginPage() {
  const login = useLogin();
  const notify = useNotify();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setLoading(true);
    try {
      await login({
        email: String(form.get('email') || ''),
        password: String(form.get('password') || ''),
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось войти', { type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        bgcolor: '#eef2f6',
        px: 2,
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 420, borderRadius: 2 }}>
        <CardContent sx={{ p: 4 }}>
          <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
            <Stack spacing={1} alignItems="center">
              <Avatar sx={{ bgcolor: 'primary.main' }}>
                <LockOutlinedIcon />
              </Avatar>
              <Typography variant="h5" fontWeight={700}>
                LEOGID Admin
              </Typography>
            </Stack>

            <TextField
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              fullWidth
            />
            <TextField
              name="password"
              label="Пароль"
              type="password"
              autoComplete="current-password"
              required
              fullWidth
            />
            <Button type="submit" variant="contained" size="large" disabled={loading}>
              Войти
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
