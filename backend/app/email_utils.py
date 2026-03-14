import os
import smtplib
from email.message import EmailMessage
from typing import Optional

def send_approval_email(to_email: str, user_name: Optional[str] = None):
    """
    Sends a synchronous email notifying the user their account has been approved.
    Designed to be run via FastAPI BackgroundTasks.
    """
    smtp_host = os.getenv("SMTP_HOST")
    smtp_port = os.getenv("SMTP_PORT")
    smtp_user = os.getenv("SMTP_USER")
    smtp_password = os.getenv("SMTP_PASSWORD")
    smtp_from = os.getenv("SMTP_FROM_EMAIL", smtp_user)

    if not all([smtp_host, smtp_port, smtp_user, smtp_password]):
        print(f"SMTP configuration missing. Skipping email dispatch to {to_email}")
        return

    msg = EmailMessage()
    msg['Subject'] = "Your Stockly Registration is Approved!"
    msg['From'] = f"Stockly AI <{smtp_from}>"
    msg['To'] = to_email

    name_greeting = f"Hi {user_name}," if user_name else "Hi,"
    company_name = "Quantajet" # Update later or make env var

    html_content = f"""
    <html>
      <body style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
          <h2 style="color: #6366f1;">Stockly Access Approved 📈</h2>
          <p>{name_greeting}</p>
          <p>Great news! An administrator has approved your registration for <strong>Stockly</strong>.</p>
          <p>You can now log in and access the real-time AI market intelligence dashboard.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="https://stockly.{company_name.lower()}.com" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Go to Dashboard</a>
          </div>
          <p style="font-size: 0.9em; color: #666;">
            If the button doesn't work, copy and paste this link into your browser:<br>
            https://stockly.{company_name.lower()}.com
          </p>
          <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;">
          <p style="font-size: 0.8em; color: #999;">This is an automated message. Please do not reply directly to this email.</p>
        </div>
      </body>
    </html>
    """

    msg.set_content("Your Stockly registration has been approved. Log in to access the dashboard.")
    msg.add_alternative(html_content, subtype='html')

    try:
        # Connect strictly over TLS if port is 587
        port = int(smtp_port)
        if port == 465:
            server = smtplib.SMTP_SSL(smtp_host, port)
        else:
            server = smtplib.SMTP(smtp_host, port)
            server.starttls()
            
        server.login(smtp_user, smtp_password)
        server.send_message(msg)
        server.quit()
        print(f"Successfully sent approval email to {to_email}")
    except Exception as e:
        print(f"Failed to send email to {to_email}. Error: {e}")
