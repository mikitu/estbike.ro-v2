"""Read-only adapters. Print a single normalized observation or fail without logging private URLs."""
from pathlib import Path
import os, sys, json, datetime, hashlib, html, urllib.parse, urllib.request, xml.etree.ElementTree as ET

root = Path(os.environ.get("ESTBIKE_SUPPLIER_ROOT", Path.home()/".local/share/estbike"))
sources = {
    "orbea": ("EST-161/catalogue.json", "Orbea Kide · EPOS"),
    "rom-euro-trade": ("EST-163/components.json", "Shimano · componente"),
    "kross": ("kw/portal-1176.json", "Kross · biciclete"),
    "woom": ("kw/portal-81.json", "Woom · biciclete"),
    "bike-expert": ("rest/bikes.xml", "Bike Expert · biciclete"),
    "cross-bike": ("rest/cross.xml", "Cross Bike · flux XML"),
    "sprint-sports": ("rest/sprint.xml", "Sprint Sports · flux XML"),
}
hosts={"bike-expert":"b2b.assport.ro","cross-bike":"feed.crossbike.partners","sprint-sports":"sprint-bike.ro"}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None

def fetch(code):
    config=root/"supplier-news"/"feeds.json"
    links=json.loads(config.read_text()) if config.exists() else {}
    if code in links:url=links[code]
    elif code=="bike-expert":url=(root/"rest/beurl").read_text().strip()
    else:
        links=json.loads((root/"rest/portal-2.json").read_text())
        url=next(x["url"] for x in links if x["name"]==code.split("-")[0])
    parsed=urllib.parse.urlsplit(url)
    if parsed.scheme!="https" or parsed.netloc!=hosts[code]:raise ValueError()
    with urllib.request.build_opener(NoRedirect).open(url,timeout=100) as r:
        if r.status!=200:raise ValueError()
        data=r.read(100_000_001)
        if len(data)>100_000_000:raise ValueError()
        return data

def clean(v):
    return " ".join(html.unescape(str(v)).split()) if v is not None else ""

def row(sku,name,bike,gtin=None,model=None,price=None,stock=None,photo=None,specs=None):
    r=dict(sku=clean(sku),name=clean(name)[:500],type="bike" if bike else "product")
    for k,v in dict(gtin=gtin,model=model,price=price,stock=stock).items():
        if clean(v):r[k]=clean(v)[:500]
    for k,v in dict(photo=photo,specs=specs).items():
        if v:r[k]=hashlib.sha256(json.dumps(v,sort_keys=True).encode()).hexdigest()
    return r

def xml(code,data):
    class SafeTree(ET.TreeBuilder):
        def doctype(self,*args):raise ValueError()
    doc=ET.fromstring(data, parser=ET.XMLParser(target=SafeTree()))
    for x in (doc[0] if code=="sprint-sports" else doc):
        g=x.findtext
        if code=="sprint-sports":
            yield row(g("sku"),g("title"),clean(g("product_category")).upper()=="BICICLETE",g("ean"),
                      price=clean(g("price"))+" "+clean(g("currency")),stock=g("quantity"),
                      photo=list(x.find("image").itertext()) if x.find("image") is not None else None,
                      specs=g("description_short"))
        elif code=="cross-bike":
            category = clean(g("category")).casefold()
            bike = category.startswith("biciclete") or (
                not category and clean(g("name")).casefold().startswith(("bicicleta ", "bicicletă ", "biciclete "))
            )
            yield row(g("sku"),g("name"),bike,g("ean"),
                      price=g("price"),stock=g("qty"),photo=list(x.find("photos").itertext()) if x.find("photos") is not None else None,
                      specs=g("description"))
        else:
            yield row(g("cod_produs"),g("nume_produs") or g("nume_listare"),True,g("cod_bare"),g("cod_master"),
                      g("pret_b2b_cu_tva"),g("stoc"),[g("imagine_"+str(i)) for i in range(1,6)],g("descriere"))

def portal(code,data):
    for x in json.loads(data):
        if code=="orbea":
            yield row(x["supplierSku"],x["name"],x["kind"]=="bike",x.get("ean"),x.get("articleCode"),
                      photo=x.get("images"),specs=x.get("specs"))
        elif code=="rom-euro-trade":
            yield row(x["supplierCode"],x["description"],False,x.get("gtin") or x.get("ean"),
                      price=x.get("price"),stock=x.get("supplierQuantity"),specs=x.get("specs"))
        else:
            yield row(x["sku"],x["name"],True,model=x["name"],photo=x.get("photo"),specs=x.get("size"))

def collect(code,offline):
    if not code.isascii() or not code.replace("-","").isalnum():raise ValueError()
    normalized=root/"supplier-news"/(code+".json")
    if normalized.exists() and code not in hosts:
        return json.loads(normalized.read_text())
    file,scope=sources[code]
    path=root/file
    current=root/"supplier-news"/Path(file).name
    if current.exists() and (not path.exists() or current.stat().st_mtime>=path.stat().st_mtime):path=current
    live=not offline and code in hosts
    if live:
        data=fetch(code)
        stamp=datetime.datetime.now(datetime.timezone.utc)
    else:
        data=path.read_bytes()
        stamp=datetime.datetime.fromtimestamp(path.stat().st_mtime,datetime.timezone.utc)
    items=list((xml if code in hosts else portal)(code,data))
    return dict(scope=scope,observed=stamp.isoformat(),complete=code in hosts,entries=items)

if __name__=="__main__":
    try:print(json.dumps(collect(sys.argv[1],"--offline" in sys.argv)))
    except Exception:sys.exit(1)
