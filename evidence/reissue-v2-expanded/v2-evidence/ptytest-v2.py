import pty,os,sys,select,subprocess,time
R='/tmp/claude-0/-home-claude/252e92a8-1150-5a19-93cb-8dbcfc2c7b21/scratchpad/r7'
env={'PATH':os.environ['PATH'],'HOME':'/root','NODE_EXTRA_CA_CERTS':'/opt/pgtls9/server.crt'}
for l in open(R+'/operator10/migrator.env'):
    if l.startswith('GHM_MIGRATOR_DATABASE_URL='):
        import re
        env['GHM_MIGRATOR_DATABASE_URL']=re.sub(r'@localhost:\d+/[^/?\s]+','@localhost:54330/ghm_disposable_test',l.split('=',1)[1].strip())
secret=open('/tmp/prov3/s/attB').read().strip()
args=['node','/home/claude/ghm-provision/scripts/provision-gateway-secrets.mjs','--secret','attestation','--action','verify','--target','disposable','--expect-host','localhost','--expect-database','ghm_disposable_test','--confirm','VERIFY:attestation:ghm_disposable_test@localhost','--evidence-dir','/tmp/prov3/ev','--trusted-roles','ghm_db_user,ghm_app_user']
pid,fd=pty.fork()
if pid==0: os.execvpe('node',args,env)
out=b''; sent=False
while True:
    r,_,_=select.select([fd],[],[],5)
    if not r: break
    try: d=os.read(fd,4096)
    except OSError: break
    if not d: break
    out+=d
    if b'hidden' in out and not sent:
        time.sleep(0.3); os.write(fd,secret.encode()+b'\r'); sent=True
os.waitpid(pid,0)
t=out.decode('latin1')
print('prompt_shown=',('Secret (input hidden)' in t),' secret_echoed_to_terminal=',(secret in t))
print(t.strip().splitlines()[-1][:200])
