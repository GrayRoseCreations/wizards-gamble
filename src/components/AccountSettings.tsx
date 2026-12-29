import { useEffect, useState } from 'react';
import { MAX_NAME } from '../net/rooms';
import { googleName, signInWithGoogle, signOut } from '../net/store';

interface Props { name: string; onNameChange: (name: string) => void; canSignIn: boolean }

/** The player's online name, and the Google login shared by all games on the Game Hub. */
export function AccountSettings({ name, onNameChange, canSignIn }: Props) {
  const [account, setAccount] = useState<string | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (canSignIn) googleName().then(setAccount).catch(console.error);
  }, [canSignIn]);

  const logIn = async () => {
    setProblem('');
    try {
      const googleAccount = await signInWithGoogle();
      setAccount(googleAccount);
      if (!name) onNameChange(googleAccount.slice(0, MAX_NAME));
    } catch (error) {
      console.error(error);
      setProblem('Could not sign in. Try again.');
    }
  };
  const logOut = () => signOut().then(() => setAccount(null)).catch(console.error);

  return (
    <>
      <label className="row">
        Display name
        <input value={name} placeholder="Player" maxLength={MAX_NAME} onChange={(e) => onNameChange(e.target.value)} />
      </label>
      {canSignIn && (account
        ? <div className="row"><span>Signed in as {account}</span><button type="button" onClick={logOut}>Sign out</button></div>
        : <button type="button" onClick={logIn}>Sign in with Google</button>)}
      {problem && <p className="warning" role="alert">{problem}</p>}
    </>
  );
}
