import { ActionButton as Button } from './ActionButton';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { ScreenShell } from './ScreenShell';
import { TextField } from './TextField';
import { colors } from '../theme';
import { useTranslate } from '../i18n';
import { useTeamSession } from '../hooks/useTeamSession';
import { SessionExpired, changePassword } from '../services/reports';
export function PasswordChange({onCancel}:{onCancel?:()=>void}){
 const t=useTranslate();const {session,endSession}=useTeamSession();const [current,setCurrent]=useState('');const [password,setPassword]=useState('');const [confirm,setConfirm]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 async function save(){if(!session)return;if(password.length<10||password!==confirm){setError('Use at least 10 characters and matching passwords.');return;}setBusy(true);setError('');try{await changePassword(session,current,password);endSession(session);}catch(e){if(e instanceof SessionExpired)endSession(session);else setError(e instanceof Error?e.message:'Could not change password.');}finally{setBusy(false);}}
 const form=<View style={styles.body}>{!onCancel&&<Text accessibilityRole="header" style={styles.title}>{t('Change password')}</Text>}
  <Text style={styles.hint}>{t('Use at least 10 characters. You will sign in again after saving.')}</Text>
  <TextField label={t('Current password')} secureTextEntry value={current} onChangeText={setCurrent}/>
  <TextField label={t('New password')} secureTextEntry value={password} onChangeText={setPassword}/>
  <TextField label={t('Confirm new password')} secureTextEntry value={confirm} onChangeText={setConfirm}/>
  {!!error&&<Text accessibilityLiveRegion="polite" style={styles.error}>{t(error)}</Text>}
  <Button mode="contained" loading={busy} disabled={busy} onPress={()=>{void save();}}>{t('Save password')}</Button></View>;
 // Without onCancel the password must be changed first, and the screen around it is already drawn.
 return onCancel?<ScreenShell title={t('Change password')} onBack={onCancel} backDisabled={busy}>{form}</ScreenShell>:form;
}
const styles=StyleSheet.create({body:{gap:16},title:{fontSize:28,lineHeight:36,fontWeight:'700',color:colors.text,letterSpacing:-0.4},hint:{fontSize:16,lineHeight:24,color:colors.muted},error:{color:'#943A31',fontSize:16,lineHeight:24}});
