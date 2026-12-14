module.exports = ({ name, code, purpose }) => {
  const isSignup = purpose === 'signup';
  const subject = isSignup
    ? `${code} is your Private Chef Missy verification code`
    : `${code} is your Private Chef Missy password reset code`;
  const message = `
Hello ${name || 'there'},

${isSignup ? 'Thank you for signing up with Private Chef Missy. To verify your email address, enter this code:' : 'We received a request to reset your Private Chef Missy password. Enter this code to continue:'}

    ${code}

This code expires in 10 minutes and can only be used once.

${isSignup ? 'If you did not try to create an account, you can safely ignore this email.' : 'If you did not request a password reset, you can safely ignore this email. Your password will stay the same.'}

Warm regards,
Private Chef Missy
`;

  return { subject, text: message.trim() };
};
