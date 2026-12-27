# Gather

Take a photo of something you're about to throw out. Gather tells you what it is and which bin it goes in.

![Three pieces of trash on a cream table. A drink can is traced in pink and the answer under it says Metal](docs/gather.jpg)

[Try it here](https://gather-ymwp.onrender.com). It runs on a free server that falls asleep, so the first load can take a minute.

## What it knows

Twelve things: batteries, food scraps, cardboard, paper, plastic, metal, clothes, shoes, trash and glass in brown, green or clear.

It's a MobileNetV2 that already knew how to look at pictures. I retrained the end of it on about 12,400 photos of garbage and held back another 3,100 to test it on. It gets 95% of those right.

The pink line around the trash is just for looks. The page finds the edge itself and the model never sees it.

## Where it falls apart

A test set that looks like the training set is an easy test. So I also ran it on [TrashNet](https://github.com/garythung/trashnet), 2,527 photos of trash on white posterboard.

| What's in the photo | How often it's right |
| --- | --- |
| Metal | 97% |
| Cardboard | 94% |
| Paper | 89% |
| Plastic | 87% |
| Glass | 84% |
| Trash | 4% |

Some TrashNet photos are in my training data too, so the good numbers are probably a little generous.

The 4% is real though. TrashNet's trash is mostly chip bags, candy wrappers and crumpled napkins. My model mostly calls them metal or plastic. My best guess at why is that it learned what things are made of and "trash" isn't a material.

When it's under 60% sure, the app puts a question mark on the answer and the line around it stays dashed. The egg carton on the front page is a good one to click.

## How it got here

I started with [TACO](https://github.com/pedropro/TACO), which is litter photographed out in the world and sorted into 60 categories. That's 1,500 photos for 60 categories, and some of them barely show up. I spent about three months on it before I accepted that it was too much for a first computer vision project.

So I cut it down to 12 categories with a lot more photos of each and finished the whole thing: training, an API and a page people can use. Learning when to make the problem smaller was the most useful part.

## Run it

You need Python 3.9 and Node 20.

```bash
git clone https://github.com/svnsvnsvn/gather
cd gather
pip install -r backend/requirements.txt
python backend/app.py
```

Then in another terminal:

```bash
cd web-app
npm install
npm run dev
```

The page is at `localhost:5173` and the model answers at `localhost:5001`. Send `/predict` a photo as a base64 data URL and it sends back all twelve guesses.

## What's in here

- `notebooks` is the training, start to finish
- `models` is the trained model
- `backend` is the Flask API
- `web-app` is the React page

## Credits

Training photos are from Kaggle's Garbage Classification dataset. The sample photos on the page are from [TrashNet](https://github.com/garythung/trashnet) by Gary Thung and Mindy Yang (MIT). I cropped them, turned a couple and cleaned up the backgrounds.
