import { useEffect, useRef } from 'react';

export function GoogleSignInButton({ clientId, onCredential, text = 'continue_with' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;

    const renderBtn = () => {
      if (!window.google?.accounts?.id || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res?.credential) onCredential(res.credential);
        },
      });
      containerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text,
      });
    };

    if (window.google?.accounts?.id) {
      renderBtn();
      return;
    }

    const scriptId = 'google-gsi-script';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderBtn);
    return () => script?.removeEventListener('load', renderBtn);
  }, [clientId, onCredential, text]);

  if (!clientId) return null;

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
        <hr style={{ flex: 1, border: 'none', borderTop: '1px solid var(--border-color)' }} />
        <span>OR</span>
        <hr style={{ flex: 1, border: 'none', borderTop: '1px solid var(--border-color)' }} />
      </div>
      <div ref={containerRef} style={{ display: 'flex', justifyContent: 'center' }} />
    </div>
  );
}
