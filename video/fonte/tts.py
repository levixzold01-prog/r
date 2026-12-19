import ssl, sys, asyncio
import edge_tts.communicate as c
c.SSL_CTX = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt")
from edge_tts import Communicate, SubMaker
async def main(text, out, voice, rate):
    com = Communicate(text, voice, rate=rate, boundary="WordBoundary")
    sm = SubMaker()
    with open(out, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] in ("WordBoundary","SentenceBoundary"):
                sm.feed(ch)
    open(out + ".srt","w").write(sm.get_srt())
asyncio.run(main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]))
