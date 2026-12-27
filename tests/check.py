"""Offline regression tests. Run with Playwright and Chromium. No HA account needed."""
from datetime import datetime
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


def check_weather_motion(browser):
    # Advance only the initial elapsed seconds. The renderer caps each frame's
    # delta, so jumping the browser clock alone cannot simulate days of uptime.
    source = (root / 'dist/pinewater-card.js').read_text()
    assert source.count('t = 0,') == 1, 'Update the elapsed-time test hook'
    scene = browser.new_page()
    scene.route('**/*', lambda route: route.abort())
    scene.add_script_tag(content=source.replace('t = 0,', 't = window.elapsed,'))
    for weather, hours in [('rainy', 6), ('pouring', 24), ('snowy', 80)]:
        changed = scene.evaluate("""([weather, hours]) => {
          window.elapsed = hours * 3600;
          let draw;
          window.requestAnimationFrame = fn => { draw = fn; return 1; };
          const card = document.createElement('pinewater-card');
          card.hass = {connected: true, states: {'weather.test': {state: weather}}};
          card.setConfig({type: 'custom:pinewater-card', weather: 'weather.test'});
          document.body.append(card);
          const ctx = card.shadowRoot.querySelector('canvas').getContext('2d');
          // Only precipitation moves here, away from smoke, vehicles and water.
          const sky = () => new Uint32Array(ctx.getImageData(0, 0, 220, 80).data.buffer);
          draw(1000);
          const before = sky();
          draw(1160);
          card.remove();
          return sky().filter((pixel, i) => pixel !== before[i]).length;
        }""", [weather, hours])
        assert changed > 20, (weather, hours, changed)
    scene.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None)
    check_weather_motion(browser)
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
    assert page.evaluate("customElements.get('pinewater-card').getStubConfig().sun") == 'sun.sun'
    assert 'sun: sun.sun' in (root / 'example.yaml').read_text().splitlines()
    # Keep the clock, weather and horizon state fixed. Only elevation changes.
    # Wait for real updates here, without synthesizing visibilitychange.
    for sun in [None, 'sun.alternate']:
        page.evaluate("""id => {
          const cfg = {...config};
          if (id) cfg.sun = id;
          else delete cfg.sun;
          card.setConfig(cfg);
        }""", sun)
        for elevation in [38, 3]:
            page.evaluate("""([id, elevation]) => {
              const state = {entity_id: id, state: 'above_horizon', attributes: {elevation}};
              card.hass = {...card.ha, states: {...card.ha.states, [id]: state}};
            }""", [sun or 'sun.sun', elevation])
            page.wait_for_function("""day => {
              const ctx = card.shadowRoot.querySelector('canvas').getContext('2d');
              const green = ctx.getImageData(160, 0, 1, 1).data[1];
              return day ? green > 110 : green > 0 && green < 95;
            }""", arg=elevation == 38, timeout=2500)
    page.evaluate('card.setConfig(config); refresh()')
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
    assert page.evaluate('card.config.sun') == 'sun.sun'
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
    print('PASS. Long-running rain and snow, live sun, lights, temperature, weather, both vehicles, connection, editor, cleanup and offline operation.')
