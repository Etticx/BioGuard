import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Menu, Text } from 'react-native-paper';
import { useTranslate } from '../i18n';
import { colors } from '../theme';
export function SelectField({label,value,options,onChange,disabled=false}:{label:string;value:string;options:{value:string;label:string}[];onChange:(value:string)=>void;disabled?:boolean}){
 const t=useTranslate();const [open,setOpen]=useState(false);
 return <View style={styles.group}><Text style={styles.label}>{label}</Text>
  <Menu visible={open} onDismiss={()=>setOpen(false)} anchor={<Button mode="outlined" icon="chevron-down" disabled={disabled} accessibilityLabel={label} style={styles.button} contentStyle={styles.content} labelStyle={styles.value} onPress={()=>setOpen(true)}>{options.find(option=>option.value===value)?.label??t('Choose')}</Button>}>
   {options.map(option=><Menu.Item key={option.value} title={option.label} titleStyle={styles.option} onPress={()=>{onChange(option.value);setOpen(false);}}/>)}</Menu></View>;
}
const styles=StyleSheet.create({group:{gap:6},label:{fontSize:15,lineHeight:21,fontWeight:'600',color:colors.text},button:{borderRadius:10,borderColor:colors.controlBorder,backgroundColor:colors.surface},
 content:{minHeight:52,flexDirection:'row-reverse',justifyContent:'space-between'},value:{fontSize:16,lineHeight:24,fontWeight:'400',letterSpacing:0,color:colors.text,marginHorizontal:14},option:{fontSize:16,color:colors.text}});
