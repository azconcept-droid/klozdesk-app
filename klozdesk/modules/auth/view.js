//@ View: account entry and recovery
      authNotice:s.authNotice,
      auth: (() => {
        const k = s.authScreen || 'signin';
        const signup = k === 'signup', signin = k === 'signin';
        let invited = false;
        try { invited = !!sessionStorage.getItem('kd-pending-invite'); } catch {}
        const screens = {
          signin: ['Welcome back', 'Pick up where you left off.', 'Sign in', 'welcome'],
          signup: [invited ? 'Join your team' : 'Let’s get you started', 'Keep your deals, conversations and follow-ups together.', 'Create account', 'welcome'],
          forgot: ['Forgot your password?', 'Enter your work email to get a password reset link.', 'Send reset link', 'invite'],
          reset: ['Choose a new password', 'Choose a password you haven’t used before.', 'Save new password', 'verified'],
          sent: ['Check your inbox', 'If an account exists for '+s.authEmail+', we’ve sent a reset link. Check your spam folder too.', 'Send again', 'invite'],
          verify: ['Verify your email', 'Open the link sent to '+s.authEmail+' to finish setting up your account.', 'Back to sign in', 'invite']
        };
        const [title, sub, action, art] = screens[k];
        const go = authScreen => {
          if (s.authBusy) return;
          if (k === 'reset') this._recovery = null;
          this.setState({authScreen,authPassword:'',authPassVisible:false,authError:'',authNotice:'',authField:''});
        };
        const submit = e => {
          e.preventDefault();
          if (s.authBusy) return;
          if (k === 'verify') return go('signin');
          const fail = (authField,authError) => {
            this.setState({authField,authError});
            e.currentTarget.elements.namedItem(authField)?.focus();
          };
          if (signup && !s.authName.trim()) return fail('name','Enter your full name.');
          if (k !== 'reset' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.authEmail.trim())) return fail('email','Enter a valid work email.');
          if (k === 'forgot' || k === 'sent') return this.requestReset();
          if (!s.authPassword) return fail('password','Enter your password.');
          if (!signin && s.authPassword.length < 8) return fail('password','Use at least 8 characters.');
          return k === 'reset' ? this.saveNewPassword() : this.authenticate();
        };
        return {
          title,sub,submit,signup,signin,mode:k,art:'assets/illustrations/'+art+'.webp',
          cta:s.authBusy ? 'Please wait…' : action,
          showEmail:signup||signin||k==='forgot',showPass:signup||signin||k==='reset',
          invite:invited && (signup||signin), hint:signup||k==='reset',
          footNote:signin?'New to Klozdesk?':signup?'Already have an account?':'',
          footCta:signin?'Get started':k==='verify'?'Change email':k==='sent'?'Change email':'Sign in',
          footAction:()=>go(signin||k==='verify'?'signup':k==='sent'?'forgot':'signin'),
          back:()=>go('signin'),sent:k==='sent',forgot:()=>go('forgot'),
          passType:s.authPassVisible?'text':'password',
          passIcon:s.authPassVisible?'hgi-view-off':'hgi-eye',
          passLabel:s.authPassVisible?'Hide password':'Show password',
          passAuto:signin?'current-password':'new-password',
          passHint:signin?'Enter your password':'Create a password',
          passOk:(s.authPassword || '').length >= 8,
          togglePass:()=>this.setState({authPassVisible:!s.authPassVisible}),
          error:s.authError,field:s.authError?s.authField:'',
          headline:signup?'Turn conversations into next steps.':'Your next move, already in sight.',
          caption:signup?'Kloza turns a voice note into a deal update you can review.':'Start the day knowing which deals need your attention.'
        };
      })(),
