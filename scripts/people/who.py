"""Who there is: what they have, and the colours of it."""
BASE=dict(skin=0xd9a07a,hair=0x4b342b,shine=0x7a5a44,brow=0x4a3126,coat=0x634a37,fluff=0x9a7a5c,shirt=0x493c36,strap=0xa27a4a,bag=0xb0854e,trousers=0x50463f,turn=0x7c614c,boot=0x5c3e2f,sole=0x45301f,dark=0x15110f)
WINE=dict(scarf=0x6b3538,scarffluff=0x99605c)
WHO=dict(
    # Who walks and who flies: both do either
    walker=dict(hair='swept',has=('satchel',),colours=dict(BASE,glove=0x4b3830)),
    friend=dict(hair='long',seed=11,parting=-1,has=('scarf',),colours=dict(BASE,skin=0xdda685,hair=0x8a4122,shine=0xc47a45,brow=0x75371f,coat=0x35595a,fluff=0x6f9490,shirt=0x3c4545,scarf=0xb07f2c,scarffluff=0xd9b063,glove=0x473a35)),
    mother=dict(hair='bun',seed=6,brows=.86,hem=.235,has=('scarf','end'),colours=dict(BASE,**WINE,hair=0x50332a,coat=0x664b31,fluff=0x9b7a52,cuff=0xa58a68)),
    son=dict(hair='short',eyes=1.14,brows=.85,has=('beanie','hood','closed','young'),colours=dict(BASE,coat=0x54433a,fluff=0x86705f,shirt=0x5a4a3c,cuff=0x9c8060,hat=0x5b5655,hatfluff=0x8d8784)),
    cook=dict(hair='curls',seed=3,hairline=.055,has=('scarf','end','hood','old'),colours=dict(BASE,**WINE,skin=0xd39b77,hair=0x857a72,shine=0xb9aea4,brow=0x5e5148,coat=0x5e4d38,fluff=0x95805f,glove=0x4b3830)),
    mechanic=dict(hair='short',has=('cap','moustache','old'),colours=dict(BASE,skin=0xc98f6b,hair=0x5e544d,shine=0x8f8378,brow=0x4c423c,coat=0x46505a,fluff=0x7d8790,shirt=0x6a4636,hat=0x4d443a,hatfluff=0x84766a,glove=0x5a4030)),
)
