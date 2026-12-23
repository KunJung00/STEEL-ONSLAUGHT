import os
D=os.path.dirname(os.path.abspath(__file__))
js=open(D+'/data.js').read()+open(D+'/terrain.js').read()+open(D+'/view.js').read()+open(D+'/app.js').read()
open(D+'/../preview.html','w').write(open(D+'/page.html').read().replace('/*JS*/',js))
