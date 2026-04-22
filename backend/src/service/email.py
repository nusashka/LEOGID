import smtplib
from fastapi import HTTPException, status
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from src.config import settings


class EmailService:
    @classmethod
    async def send_verification_code(cls, recipient: str, code: str) -> bool:
        """Отправляет код подтверждения на email"""
        
        subject = "Код подтверждения email"
        
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                .container {{
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                    font-family: Arial, sans-serif;
                }}
                .code {{
                    font-size: 32px;
                    font-weight: bold;
                    color: #4CAF50;
                    text-align: center;
                    padding: 20px;
                    background-color: #f5f5f5;
                    border-radius: 10px;
                    margin: 20px 0;
                }}
                .footer {{
                    font-size: 12px;
                    color: #666;
                    text-align: center;
                    margin-top: 30px;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <h2>Подтверждение email</h2>
                <p>Здравствуйте!</p>
                <p>Для подтверждения email введите следующий код:</p>
                <div class="code">{code}</div>
                <p>Код действителен в течение 15 минут.</p>
                <p>Если вы не запрашивали подтверждение, проигнорируйте это письмо.</p>
                <div class="footer">
                    <p>Это автоматическое сообщение, пожалуйста, не отвечайте на него.</p>
                </div>
            </div>
        </body>
        </html>
        """
        
        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = settings.MAIL_USERNAME
        msg['To'] = recipient
        
        part = MIMEText(html_content, 'html')
        msg.attach(part)
        
        try:
            server = smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT)
            server.starttls()
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.send_message(msg)
            server.quit()
            return True
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Email sending error: {e}")
        
    @classmethod
    async def send_reset_code(cls, recipient: str, code: str) -> bool:
        """Отправляет код для восстановления пароля на email"""
        
        subject = "Восстановление пароля"
        
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                .container {{
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                    font-family: Arial, sans-serif;
                }}
                .code {{
                    font-size: 32px;
                    font-weight: bold;
                    color: #FF6B35;
                    text-align: center;
                    padding: 20px;
                    background-color: #f5f5f5;
                    border-radius: 10px;
                    margin: 20px 0;
                }}
                .warning {{
                    background-color: #FFF3E0;
                    border-left: 4px solid #FF6B35;
                    padding: 15px;
                    margin: 20px 0;
                    font-size: 14px;
                }}
                .footer {{
                    font-size: 12px;
                    color: #666;
                    text-align: center;
                    margin-top: 30px;
                }}
                .button {{
                    display: inline-block;
                    padding: 10px 20px;
                    background-color: #FF6B35;
                    color: white;
                    text-decoration: none;
                    border-radius: 5px;
                    margin: 20px 0;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <h2>Восстановление пароля</h2>
                <p>Здравствуйте!</p>
                <p>Вы запросили восстановление пароля для вашей учетной записи.</p>
                <p>Для сброса пароля введите следующий код подтверждения:</p>
                <div class="code">{code}</div>
                <div class="warning">
                    <strong>⚠️ Важно:</strong>
                    <ul>
                        <li>Никому не сообщайте этот код</li>
                        <li>Если вы не запрашивали восстановление пароля, проигнорируйте это письмо</li>
                    </ul>
                </div>
                <p>После ввода кода вы сможете создать новый пароль для входа в систему.</p>
                <div class="footer">
                    <p>Это автоматическое сообщение, пожалуйста, не отвечайте на него.</p>
                    <p>Для безопасности вашей учетной записи рекомендуется использовать сложный пароль.</p>
                </div>
            </div>
        </body>
        </html>
        """
        
        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = settings.MAIL_USERNAME
        msg['To'] = recipient
        
        part = MIMEText(html_content, 'html')
        msg.attach(part)
        
        try:
            server = smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT)
            server.starttls()
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.send_message(msg)
            server.quit()
            return True
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Password reset email sending error: {e}")