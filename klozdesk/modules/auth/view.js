//@ View: sign-in / sign-up screens
      // auth
      auth: Object.assign((() => {
        const k = s.authScreen;
        const enter = () => this.authenticate();
        if (k === 'signup') return { title:'Create your Klozdesk workspace', sub:'Start with a deal and an authorized debrief.',
          cta:'Create workspace', showName:true, showPass:true, showRole:true, showEmail:true, isSignin:false, passHint:'At least 8 characters',
          footNote:'Already have a workspace?', footCta:'Sign in', footAction:() => this.setState({ authScreen:'signin', authError:'' }), submit:enter };
        if (k === 'forgot') return { title:'Reset your password', sub:'Enter your account email. We will send a link to choose a new password.',
          cta:'Send reset link', showName:false, showPass:false, showRole:false, showEmail:true, isSignin:false,
          footNote:'Remembered it?', footCta:'Back to sign in', footAction:() => this.setState({ authScreen:'signin', authNotice:'', authError:'' }), submit:() => this.requestReset() };
        if (k === 'reset') return { title:'Choose a new password', sub:'Use at least 8 characters. You will be signed in afterwards.',
          cta:'Save new password', showName:false, showPass:true, showRole:false, showEmail:false, isSignin:false, passHint:'New password',
          footNote:'Changed your mind?', footCta:'Back to sign in', footAction:() => { this._recovery = null; this.setState({ authScreen:'signin', authNotice:'' }); }, submit:() => this.saveNewPassword() };
        return { title:'Sign in to Klozdesk', sub:'Return to your deals, evidence and next actions.',
          cta:'Sign in', showName:false, showPass:true, showRole:false, showEmail:true, isSignin:true, passHint:'At least 8 characters',
          footNote:'New here?', footCta:'Create a workspace', footAction:() => this.setState({ authScreen:'signup', authError:'' }), submit:enter };
      })(), {
        passType: s.authPassVisible ? 'text' : 'password',
        passIcon: s.authPassVisible ? 'hgi-view-off' : 'hgi-eye',
        passLabel: s.authPassVisible ? 'Hide password' : 'Show password',
        passVisible: !!s.authPassVisible,
        passAuto: s.authScreen === 'signin' || !s.authScreen ? 'current-password' : 'new-password',
        lastUsed: (s.authScreen === 'signin' || !s.authScreen) && s.lastAuthMethod === 'email',
        togglePass: () => this.setState({ authPassVisible: !s.authPassVisible })
      }),
      goForgot: () => this.setState({ authScreen:'forgot', authError:'', authNotice:'' }), authNotice: s.authNotice,
      authTicker: [
        { agent:'Capture', text:'Site visits and buyer conversations', when:'' },
        { agent:'Review', text:'Source-linked proposed changes', when:'' },
        { agent:'Deals', text:'Approved commercial facts', when:'' },
        { agent:'Today', text:'Your next action', when:'' }
      ],
