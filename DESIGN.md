# Direction: her things

Her world as objects she can pick up and throw: perfume, handbag, heel, book, heart and her own photo prints.

- Colour: paper #f1f1ef, ink #1b1b1b, soft ink #656561, rule #d8d8d4. One accent, #e5383b, used only on hearts. Light only, on purpose.
- Type: Jost, weight 400, 500 for small emphasis. Poems keep their own line breaks.
- Three moments: her things falling in under the message, the poem moving with the voice, a book that spins when dragged. Everything else is quick feedback.
- Motion: taps 120 to 250 ms, screens 300 to 400 ms, transform and opacity only. The 3D stops drawing when it is at rest or off screen. Reduced motion turns transitions off.
- Tokens are at the top of public/style.css.

Opening: his whole message on one screen, her things and her photo falling in underneath, and one button to today's poem.

# Files in the private bucket (nkem-files)

- Books: `Title - Author.pdf`. Optional cover with the same name ending `.jpg`.
- Photos: `photos/1.jpg`, `photos/2.jpg` and so on.
- Message: `message.txt`

Books are added and removed at `/add`, opened with its own private link. It makes the cover from page one.
