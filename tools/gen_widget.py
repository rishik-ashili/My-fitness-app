import os
R='/home/claude/my-fitness-app/app/src/main/res'
A='xmlns:android="http://schemas.android.com/apk/res/android"'
def tv(id,text,size,color='#FFFFFF',bold=False,lines=1,extra='',w='match_parent',h='wrap_content'):
    return f'''<TextView android:id="@+id/{id}" android:layout_width="{w}" android:layout_height="{h}" android:text="{text}" android:textSize="{size}sp" android:textColor="{color}" android:maxLines="{lines}" android:ellipsize="end" {'android:textStyle="bold"' if bold else ''} android:includeFontPadding="false" {extra}/>'''
SOFT='#A3ACB7'
def header(add_pill):
    pill = f'''<TextView android:id="@+id/w_add" android:layout_width="wrap_content" android:layout_height="34dp" android:background="@drawable/widget_pill" android:gravity="center" android:paddingStart="14dp" android:paddingEnd="14dp" android:text="+ Food" android:textColor="#16191D" android:textSize="14sp" android:textStyle="bold"/>''' if add_pill else tv('w_count','0/9',14,SOFT,True,1,'android:gravity="end"','wrap_content')
    mic = '''<TextView android:id="@+id/w_mic" android:layout_width="40dp" android:layout_height="34dp" android:layout_marginStart="6dp" android:layout_marginEnd="6dp" android:background="@drawable/widget_pill2" android:gravity="center" android:text="🎙" android:textSize="15sp" android:contentDescription="Log by voice"/>'''
    pill = mic + pill
    return f'''<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:gravity="center_vertical">
  <FrameLayout android:layout_width="30dp" android:layout_height="30dp">
    <ImageView android:id="@+id/w_badge_bg" android:layout_width="match_parent" android:layout_height="match_parent" android:src="@drawable/widget_badge" android:importantForAccessibility="no"/>
    {tv('w_badge','A',15,'#FFFFFF',True,1,'android:gravity="center"','match_parent','match_parent')}
  </FrameLayout>
  {tv('w_day','Chest &amp; triceps',15,'#FFFFFF',True,1,'android:layout_marginStart="10dp" android:layout_weight="1"','0dp')}
  {pill}
</LinearLayout>'''
def kcal(big=30):
    return f'''<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:gravity="bottom" android:layout_marginTop="12dp">
  {tv('w_kcal','1550 kcal left',big,'#FFFFFF',True,1,'android:layout_weight="1"','0dp')}
  {tv('w_streak','',13,'#F4C842',True,1,'android:layout_marginStart="8dp"','wrap_content')}
</LinearLayout>
<ProgressBar android:id="@+id/w_bar" style="@android:style/Widget.Material.ProgressBar.Horizontal" android:layout_width="match_parent" android:layout_height="8dp" android:layout_marginTop="8dp" android:max="100" android:progress="0" android:progressTint="#FF6F62" android:progressBackgroundTint="#3A4048"/>'''
def macro(id,label,color):
    return f'''<LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical" android:layout_marginEnd="10dp">
    {tv('w_'+id,label,12,SOFT)}
    <ProgressBar android:id="@+id/w_{id}_bar" style="@android:style/Widget.Material.ProgressBar.Horizontal" android:layout_width="match_parent" android:layout_height="5dp" android:layout_marginTop="5dp" android:max="100" android:progressTint="{color}" android:progressBackgroundTint="#3A4048"/>
  </LinearLayout>'''
def macros():
    return f'''<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:layout_marginTop="12dp">
  {macro('p','Protein',"#86A5FF")}{macro('c','Carbs',"#F4C842")}{macro('f','Fat',"#63C985")}
</LinearLayout>'''
def strip():
    cells=''.join(f'''<FrameLayout android:layout_width="0dp" android:layout_height="38dp" android:layout_weight="1" android:layout_marginEnd="{0 if i==6 else 4}dp">
    <ImageView android:id="@+id/w_s{i}bg" android:layout_width="match_parent" android:layout_height="match_parent" android:src="@drawable/widget_cell" android:importantForAccessibility="no"/>
    {tv(f'w_s{i}','M',11,'#FFFFFF',False,2,'android:gravity="center" android:lineSpacingMultiplier="1.05"','match_parent','match_parent')}
  </FrameLayout>''' for i in range(7))
    return f'''<LinearLayout android:id="@+id/w_strip" android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:layout_marginTop="12dp">{cells}</LinearLayout>'''
def btn(id,text,primary,weight=1):
    return f'''<TextView android:id="@+id/{id}" android:layout_width="0dp" android:layout_weight="{weight}" android:layout_height="40dp" android:background="@drawable/{'widget_pill' if primary else 'widget_pill2'}" android:gravity="center" android:text="{text}" android:textColor="{'#16191D' if primary else '#FFFFFF'}" android:textSize="14sp" android:textStyle="bold" android:maxLines="1" android:ellipsize="end" android:paddingStart="8dp" android:paddingEnd="8dp"/>'''
def actions(coach):
    b=[btn('w_go','Start workout',True,1.6),btn('w_food','+ Food',False),btn('w_weigh','Weight',False)]+([btn('w_coach','Coach',False)] if coach else [])
    return '<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:layout_marginTop="12dp">'+ '<FrameLayout android:layout_width="6dp" android:layout_height="1dp"/>'.join(b)+'</LinearLayout>'
def root(inner,pad=16):
    return f'''<?xml version="1.0" encoding="utf-8"?>
<LinearLayout {A} android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent" android:background="@drawable/widget_bg" android:orientation="vertical" android:padding="{pad}dp">
{inner}
</LinearLayout>'''
small=root(header(True)+kcal(28)+tv('w_sub','0 of 9 exercises',13,SOFT,False,2,'android:layout_marginTop="8dp"'))
nextline=f'''<LinearLayout android:id="@+id/w_nextbox" android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical" android:layout_marginTop="12dp">
  {tv('w_nextl','Next up',12,SOFT)}{tv('w_next','Incline dumbbell press',15,'#FFFFFF',True,1,'android:layout_marginTop="3dp"')}
</LinearLayout>'''
med=root(header(False)+kcal(30)+macros()+nextline+strip()+'<FrameLayout android:layout_width="1dp" android:layout_height="0dp" android:layout_weight="1"/>'+actions(False))
rows=''.join(tv(f'w_e{i}','',14,'#FFFFFF',False,1,'android:layout_marginTop="7dp"') for i in range(8))
large=root(header(False)+kcal(32)+macros()+strip()+
  f'''<LinearLayout android:layout_width="match_parent" android:layout_height="0dp" android:layout_weight="1" android:orientation="horizontal" android:layout_marginTop="14dp">
  <LinearLayout android:id="@+id/w_listbox" android:layout_width="0dp" android:layout_height="match_parent" android:layout_weight="1.35" android:orientation="vertical">
    {tv('w_listh','Workout',12,SOFT)}{rows}
  </LinearLayout>
  <LinearLayout android:layout_width="0dp" android:layout_height="match_parent" android:layout_weight="1" android:orientation="vertical" android:layout_marginStart="14dp">
    {tv('w_wl','Weight',12,SOFT)}{tv('w_wt','–',24,'#FFFFFF',True,1,'android:layout_marginTop="4dp"')}{tv('w_wsub','Log a weigh-in',12,SOFT,False,3,'android:layout_marginTop="4dp"')}
    {tv('w_tipl','Coach',12,SOFT,False,1,'android:layout_marginTop="14dp"')}{tv('w_tip','',13,'#DDE2E7',False,6,'android:layout_marginTop="4dp" android:lineSpacingMultiplier="1.1"')}
  </LinearLayout>
</LinearLayout>'''+actions(True))
for n,x in [('widget',small),('widget_m',med),('widget_l',large)]:
    open(f'{R}/layout/{n}.xml','w').write(x)
open(f'{R}/drawable/widget_pill.xml','w').write('<?xml version="1.0" encoding="utf-8"?>\n<shape '+A+' android:shape="rectangle"><solid android:color="#FFFFFF"/><corners android:radius="20dp"/></shape>')
open(f'{R}/drawable/widget_pill2.xml','w').write('<?xml version="1.0" encoding="utf-8"?>\n<shape '+A+' android:shape="rectangle"><solid android:color="#2A2F36"/><corners android:radius="20dp"/></shape>')
open(f'{R}/drawable/widget_badge.xml','w').write('<?xml version="1.0" encoding="utf-8"?>\n<shape '+A+' android:shape="rectangle"><solid android:color="#FFFFFF"/><corners android:radius="9dp"/><size android:width="30dp" android:height="30dp"/></shape>')
open(f'{R}/drawable/widget_cell.xml','w').write('<?xml version="1.0" encoding="utf-8"?>\n<shape '+A+' android:shape="rectangle"><solid android:color="#FFFFFF"/><corners android:radius="10dp"/><size android:width="32dp" android:height="38dp"/></shape>')
print('ok')
