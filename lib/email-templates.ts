/**
 * email-templates.ts
 *
 * Email templates embedded as strings so they are bundled with your code and work
 * on serverless hosts (no filesystem reads at runtime).
 * Placeholders look like {{name}} and are filled in by mail.ts.
 */

export const verifyEmailHtml = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>Verify your email</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style>
    body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table { border-collapse: collapse; mso-table-lspace: 0; mso-table-rspace: 0; }
    img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
    a { text-decoration: none; }

    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; }
      .px { padding-left: 24px !important; padding-right: 24px !important; }
      .btn a { display: block !important; }
    }

    @media (prefers-color-scheme: dark) {
      .bg-page { background-color: #0E0E0E !important; }
      .bg-card { background-color: #1A1A1A !important; border-color: #2A2A2A !important; }
      .text-main { color: #F5F5F2 !important; }
      .text-muted { color: #A8A8A2 !important; }
      .btn-cell { background-color: #F5F5F2 !important; }
      .btn-link { color: #111111 !important; }
      .divider { border-top-color: #2A2A2A !important; }
      .link { color: #F5F5F2 !important; }
    }
  </style>
</head>

<body class="bg-page" style="margin:0; padding:0; background-color:#F4F4F2;">

  <!-- Preheader: shown in the inbox preview, hidden in the body -->
  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; line-height:1px; color:#F4F4F2;">
    Confirm your email address to finish setting up your {{app_name}} account.
    &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" style="background-color:#F4F4F2;">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <table role="presentation" class="container" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px; max-width:560px;">

          <!-- Logo -->
          <tr>
            <td align="left" style="padding:0 0 24px 4px;">
              <img src="{{logo_url}}" width="40" height="40" alt="{{app_name}}" style="display:block; width:40px; height:40px; border-radius:10px;">
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td class="bg-card px" style="background-color:#FFFFFF; border:1px solid #E5E5E1; border-radius:16px; padding:40px 40px 36px 40px;">

              <h1 class="text-main" style="margin:0 0 12px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:24px; line-height:32px; font-weight:600; color:#111111;">
                Verify your email address
              </h1>

              <p class="text-muted" style="margin:0 0 28px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:16px; line-height:24px; color:#55554F;">
                Hi {{name}}, thanks for signing up for {{app_name}}. Confirm that this is your email address to finish setting up your account.
              </p>

              <!-- Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn" style="margin:0 0 28px 0;">
                <tr>
                  <td class="btn-cell" align="center" bgcolor="#111111" style="background-color:#111111; border-radius:10px;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="{{verify_url}}" style="height:48px; v-text-anchor:middle; width:220px;" arcsize="20%" stroke="f" fillcolor="#111111">
                      <w:anchorlock/>
                      <center style="color:#FFFFFF; font-family:Arial, sans-serif; font-size:16px; font-weight:bold;">Verify email</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="{{verify_url}}" class="btn-link" target="_blank" style="display:inline-block; padding:14px 32px; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:16px; line-height:20px; font-weight:600; color:#FFFFFF; border-radius:10px;">
                      Verify email
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>

              <p class="text-muted" style="margin:0 0 24px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:14px; line-height:22px; color:#6B6B66;">
                This link expires in {{expires_in}}. If it has expired, you can request a new one from the sign-in page.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="divider" style="border-top:1px solid #E5E5E1; font-size:0; line-height:0; height:1px;">&nbsp;</td>
                </tr>
              </table>

              <p class="text-muted" style="margin:20px 0 6px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:13px; line-height:20px; color:#6B6B66;">
                Button not working? Copy and paste this link into your browser:
              </p>
              <p style="margin:0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:13px; line-height:20px; word-break:break-all;">
                <a href="{{verify_url}}" class="link" target="_blank" style="color:#111111; text-decoration:underline;">{{verify_url}}</a>
              </p>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="px" align="left" style="padding:24px 8px 0 8px;">
              <p class="text-muted" style="margin:0 0 8px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:12px; line-height:18px; color:#6B6B66;">
                If you didn't create a {{app_name}} account, you can safely ignore this email and no account will be activated.
              </p>
              <p class="text-muted" style="margin:0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:12px; line-height:18px; color:#6B6B66;">
                Questions? Contact <a href="mailto:{{support_email}}" class="link" style="color:#111111; text-decoration:underline;">{{support_email}}</a>
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;

export const verifyEmailText = `Verify your email address

Hi {{name}}, thanks for signing up for {{app_name}}. Confirm that this is your email address to finish setting up your account:

{{verify_url}}

This link expires in {{expires_in}}. If it has expired, you can request a new one from the sign-in page.

If you didn't create a {{app_name}} account, you can safely ignore this email and no account will be activated.

Questions? Contact {{support_email}}
`;

export const resetEmailHtml = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>Reset your password</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style>
    body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table { border-collapse: collapse; mso-table-lspace: 0; mso-table-rspace: 0; }
    img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
    a { text-decoration: none; }

    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; }
      .px { padding-left: 24px !important; padding-right: 24px !important; }
      .btn a { display: block !important; }
    }

    @media (prefers-color-scheme: dark) {
      .bg-page { background-color: #0E0E0E !important; }
      .bg-card { background-color: #1A1A1A !important; border-color: #2A2A2A !important; }
      .text-main { color: #F5F5F2 !important; }
      .text-muted { color: #A8A8A2 !important; }
      .btn-cell { background-color: #F5F5F2 !important; }
      .btn-link { color: #111111 !important; }
      .divider { border-top-color: #2A2A2A !important; }
      .link { color: #F5F5F2 !important; }
    }
  </style>
</head>

<body class="bg-page" style="margin:0; padding:0; background-color:#F4F4F2;">

  <!-- Preheader: shown in the inbox preview, hidden in the body -->
  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; line-height:1px; color:#F4F4F2;">
    Use this link to choose a new password for your {{app_name}} account.
    &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" style="background-color:#F4F4F2;">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <table role="presentation" class="container" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px; max-width:560px;">

          <!-- Logo -->
          <tr>
            <td align="left" style="padding:0 0 24px 4px;">
              <img src="{{logo_url}}" width="40" height="40" alt="{{app_name}}" style="display:block; width:40px; height:40px; border-radius:10px;">
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td class="bg-card px" style="background-color:#FFFFFF; border:1px solid #E5E5E1; border-radius:16px; padding:40px 40px 36px 40px;">

              <h1 class="text-main" style="margin:0 0 12px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:24px; line-height:32px; font-weight:600; color:#111111;">
                Reset your password
              </h1>

              <p class="text-muted" style="margin:0 0 28px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:16px; line-height:24px; color:#55554F;">
                Hi {{name}}, we received a request to reset the password for your {{app_name}} account. Click the button below to choose a new password.
              </p>

              <!-- Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn" style="margin:0 0 28px 0;">
                <tr>
                  <td class="btn-cell" align="center" bgcolor="#111111" style="background-color:#111111; border-radius:10px;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="{{reset_url}}" style="height:48px; v-text-anchor:middle; width:220px;" arcsize="20%" stroke="f" fillcolor="#111111">
                      <w:anchorlock/>
                      <center style="color:#FFFFFF; font-family:Arial, sans-serif; font-size:16px; font-weight:bold;">Reset password</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="{{reset_url}}" class="btn-link" target="_blank" style="display:inline-block; padding:14px 32px; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:16px; line-height:20px; font-weight:600; color:#FFFFFF; border-radius:10px;">
                      Verify email
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>

              <p class="text-muted" style="margin:0 0 24px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:14px; line-height:22px; color:#6B6B66;">
                This link expires in {{expires_in}} and can only be used once. If it has expired, you can request a new one from the sign-in page.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="divider" style="border-top:1px solid #E5E5E1; font-size:0; line-height:0; height:1px;">&nbsp;</td>
                </tr>
              </table>

              <p class="text-muted" style="margin:20px 0 6px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:13px; line-height:20px; color:#6B6B66;">
                Button not working? Copy and paste this link into your browser:
              </p>
              <p style="margin:0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:13px; line-height:20px; word-break:break-all;">
                <a href="{{reset_url}}" class="link" target="_blank" style="color:#111111; text-decoration:underline;">{{reset_url}}</a>
              </p>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="px" align="left" style="padding:24px 8px 0 8px;">
              <p class="text-muted" style="margin:0 0 8px 0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:12px; line-height:18px; color:#6B6B66;">
                If you didn't request a password reset, you can safely ignore this email. Your password won't change unless you open the link above and set a new one.
              </p>
              <p class="text-muted" style="margin:0; font-family:-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size:12px; line-height:18px; color:#6B6B66;">
                Questions? Contact <a href="mailto:{{support_email}}" class="link" style="color:#111111; text-decoration:underline;">{{support_email}}</a>
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;

export const resetEmailText = `Reset your password

Hi {{name}}, we received a request to reset the password for your {{app_name}} account. Use this link to choose a new password:

{{reset_url}}

This link expires in {{expires_in}} and can only be used once. If it has expired, you can request a new one from the sign-in page.

If you didn't request a password reset, you can safely ignore this email. Your password won't change unless you open the link above and set a new one.

Questions? Contact {{support_email}}
`;