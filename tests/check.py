"""Offline regression tests. Run with Playwright and Chromium. No HA account needed."""
from datetime import datetime
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None)
    page = browser.new_page(viewport={'width': 1024, 'height': 820})
    errors, traffic = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: traffic.append(req.url) if not req.url.startswith('file:') else None)
    page.clock.set_fixed_time(datetime.fromisoformat('2032-05-17T18:42:00+00:00'))
    page.goto((root / 'demo.html').as_uri())
    page.wait_for_timeout(300)
    assert not errors, errors
    def sync():
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_timeout(190)
        assert not errors, errors
    def color(x, y):
        return page.locator('canvas').evaluate(
            '(c,p)=>Array.from(c.getContext("2d").getImageData(...p,1,1).data).slice(0,3)',[x,y])
    def lamp(key, x, y):
        page.locator('#'+key).uncheck()
        sync()
        dark = color(x, y)
        page.locator('#'+key).check()
        sync()
        assert color(x,y)[0] > dark[0]+40, (key,dark,color(x,y))
    assert page.locator('#clock').inner_text() == '6:42'
    assert page.locator('#health').inner_text() == ''
    for args in [('loft_left',235,90),('loft_right',246,92),('ground_left',222,109),
                 ('ground_right',257,109),('skylight',277,94),('entry',239,108),('lanterns',193,117)]:
        lamp(*args)
    for temp, unit, on in [('70','°F',False),('70.1','°F',True),('20','°C',False),
                           ('22','°C',True),('unavailable','°F',False)]:
        page.evaluate("""([v,u])=>{const a=card.ha.states[config.indoor];a.state=v;a.attributes.unit_of_measurement=u}""", [temp,unit])
        sync()
        assert (color(256,127)[0]>180)==on, (temp,unit)
    for condition,name in [('snowy','Snow'),('rainy','Rain'),('fog','Fog'),('sunny','Sunny')]:
        page.select_option('select',condition)
        sync()
        assert page.locator('#condition').inner_text()==name
    for pickup,sedan in [(True,False),(True,True),(False,True),(False,False)]:
        page.locator('#truck').set_checked(pickup)
        page.locator('#sedan').set_checked(sedan)
        sync()
        page.wait_for_timeout(3100)
        r,_,b=color(330,138)
        assert (r-b>60)==pickup
        assert (color(291,145)[2]>145)==sedan
    page.evaluate('card.ha.connected=false')
    sync()
    assert page.locator('#condition').inner_text()=='Reconnecting…'
    page.evaluate('card.ha.connected=true')
    sync()
    assert page.locator('#condition').inner_text()=='Sunny'
    page.evaluate("""()=>{
      const edit=customElements.get('pinewater-card').getConfigElement();
      edit.hass=card.ha;edit.setConfig({type:'custom:pinewater-card'});
      edit.addEventListener('config-changed',e=>card.setConfig(e.detail.config));
      document.body.append(edit);
    }""")
    page.locator('pinewater-editor select[name=truck]').select_option('person.example_truck')
    assert page.evaluate('card.config.truck')=='person.example_truck'
    page.locator('pinewater-editor select[name=truck]').select_option('')
    assert page.evaluate('card.config.truck') is None
    sync()
    assert page.locator('#health').inner_text()==''
    assert page.locator('#condition').inner_text()==''
    page.evaluate('card.remove()')
    assert page.evaluate('card.stop') is None
    assert not traffic, traffic
    assert not errors, errors
    browser.close()
    print('PASS. Lights, temperature, weather, both vehicles, connection, editor, cleanup and offline operation.')
