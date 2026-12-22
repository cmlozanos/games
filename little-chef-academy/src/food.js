// Artwork in a 100-unit square. The caller owns the canvas and its clear cycle.
export function drawFood(ctx, id, size) {
  const ink = '#612b22', forest = '#174729', plum = '#412050';
  const glint = '#fffde5df', glow = '#ffffff70', shade = '#67152c38';

  function gradient(g, colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function wash(...colors) {
    return gradient(ctx.createLinearGradient(30, 14, 65, 88), colors);
  }
  function round(x, y, r, ...colors) {
    return gradient(ctx.createRadialGradient(x, y, 0, x, y, r), colors);
  }
  function paint(path, fill, stroke, width) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
  }
  function shape(d, fill, stroke = ink, width = 3.2) {
    paint(new Path2D(d), fill, stroke, width);
  }
  function line(d, color, width = 2.5) {
    shape(d, null, color, width);
  }
  function oval(x, y, rx, ry, fill, angle = 0, stroke, width = 3) {
    const path = new Path2D();
    path.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    paint(path, fill, stroke, width);
  }
  function shine(x, y, r = 1) {
    oval(x, y, 6*r, 3*r, glint, -.8);
    oval(x+7*r, y-6*r, 1.8*r, 1.8*r, glint);
  }
  function leaf() {
    shape('M49 26 Q54 4 81 8 Q77 31 49 26Z', round(60, 10, 21, '#e8ff72', '#79c820', '#25803a'), forest, 2.7);
    line('M51 25 Q62 17 71 14', '#39792e', 2);
  }
  const greens = wash('#e4fa55', '#76c825', '#168449', '#105137');
  const red = round(32, 37, 59, '#ff9964', '#ff3931', '#dd0a30', '#980a33');
  const gold = wash('#fff48b', '#ffca22', '#f17b0a');
  const cream = wash('#fffdf2', '#fff0bd', '#e59c63');

  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.lineCap = ctx.lineJoin = 'round';
  switch (id) {
    case 'apple':
      line('M50 34 Q51 19 40 10', ink, 8);
      line('M48 22 L41 11', '#c17a3a', 3);
      leaf();
      shape('M49 31 C12 8 0 56 23 84 Q34 98 50 90 Q71 100 83 76 C104 31 76 14 49 31Z', red);
      line('M40 32 Q50 38 60 32', '#a91828', 3);
      shape('M19 47 Q26 24 44 36 Q25 40 25 61Z', glow, null);
      shine(28, 42);
      line('M65 84 Q75 81 80 65', '#ff7462', 3);
      break;
    case 'banana':
      ctx.translate(0, .5);
      ctx.scale(1.035, 1.035);
      shape('M8 67 Q62 77 70 23 L66 11 L77 7 L81 18 C108 59 55 110 11 79Z', gold);
      shape('M9 70 Q56 88 82 28 Q78 68 49 79 Q25 87 9 70', '#fff27e', null);
      line('M18 79 Q54 95 81 51', '#ce740b');
      line('M22 72 Q65 71 74 34', glint, 3.5);
      shape('M66 12 L77 7 L80 15 L70 19Z', '#84983a', ink, 2.4);
      shape('M7 68 L13 67 L16 77 L11 80Z', '#88482d', ink, 2);
      break;
    case 'carrot':
      shape('M57 36 C41 15 58 1 63 13 L65 23 Q74 1 82 11 Q90 16 76 28 C96 19 100 38 78 39 L64 44Z', greens, forest);
      line('M63 39 L78 15 M66 38 L86 32', '#378332');
      shape('M9 86 Q25 30 48 25 C69 18 85 41 69 58 Q48 78 15 92 Q6 95 9 86Z', wash('#ffde57','#ff9120','#ec4809','#bd3116'));
      shape('M13 89 Q55 64 72 42 Q78 60 13 89Z', shade, null);
      line('M24 62 Q42 23 55 31', '#ffdb77', 5);
      line('M35 38 l9 6 M25 55 l7 5 M58 66 l-8 -8 M37 79 l-4 -5', '#b44112', 3);
      break;
    case 'cheese':
      shape('M8 44 L63 13 Q86 17 92 40 L92 76 L11 88Z', gold);
      shape('M8 44 L63 13 Q86 17 92 40 L8 48Z', wash('#fff897','#ffe03b'));
      line('M14 51 L87 43', '#fff89a', 3);
      for (const [x,y,r] of [[28,64,8],[55,73,6],[75,57,9],[53,33,6],[69,26,4]]) {
        const h = y<40 ? r*.55 : r;
        oval(x,y+2,r,h,'#ffea74');
        oval(x,y,r,h,round(x,y+h,r*2,'#ffb323','#c45808'));
      }
      break;
    case 'tomato':
      shape('M49 24 C74 14 95 35 92 58 C89 98 12 99 8 58 C5 34 24 17 49 24Z', red);
      shape('M18 67 Q47 89 82 60 Q76 82 51 82 Q29 83 18 67Z', shade, null);
      shape('M46 31 L29 19 L47 22 L55 10 L57 24 L76 21 L63 32 L76 40 L55 37 L44 49 L45 36 L24 38Z', greens, forest, 2.8);
      line('M52 31 Q49 23 55 13', '#45742a', 4);
      shine(23, 46, 1.15);
      line('M71 76 Q84 69 85 54', '#ff8460', 3);
      break;
    case 'grape':
      ctx.translate(.5, -1);
      line('M45 31 Q52 13 64 10', ink, 6);
      shape('M48 27 Q35 4 14 10 L21 21 L13 26 Q32 39 48 27Z', greens, forest);
      line('M45 26 L25 16', '#348233');
      for (const [x,y] of [[49,79],[35,62],[64,61],[76,40],[49,33],[23,41],[50,52]]) {
        oval(x,y,15,15,round(x-5,y-6,21,'#eeaaff','#a349d6','#522079'),0,plum,2.7);
        shine(x-6,y-6,.56);
      }
      break;
    case 'bread':
      shape('M16 49 Q-1 35 16 23 L44 12 Q72 2 88 25 Q97 38 87 48 L87 73 L61 89 L16 85Z', wash('#ffdd88','#d87a29','#913914'));
      line('M62 52 L86 43 M64 81 L82 70', '#9c431a', 3);
      shape('M15 49 C-9 18 82 7 63 51 L62 82 Q62 91 52 90 L20 87 Q13 86 14 79Z', '#e48932');
      shape('M21 47 C-2 24 70 16 57 46 L56 80 Q55 84 49 84 L20 81Z', cream, '#ab521c', 2);
      line('M18 37 Q25 28 40 29 M45 17 Q65 15 74 27', glint, 4);
      for (const [x,y,r] of [[29,49,3],[43,60,4],[27,70,2],[48,42,2]]) oval(x,y,r,r,'#d98a4680');
      break;
    case 'milk':
      ctx.translate(-1, 0);
      shape('M21 29 L32 15 L32 7 H70 V16 L81 31 V84 L59 93 L21 87Z', wash('#f8ffff','#d8f6ff','#6ab6fc'), '#173963');
      shape('M59 31 L70 16 L81 31 V84 L59 93Z', wash('#9eeaff','#2585de','#114fa0'), '#173963', 2.6);
      shape('M22 42 Q39 34 59 44 V80 Q38 73 22 79Z', wash('#44dbff','#188fee','#274cba'), null);
      shape('M39 46 C37 52 25 60 31 68 C37 77 54 70 48 59Z', '#fff', '#225aaa', 1.8);
      line('M32 15 L70 16 M22 29 L59 31 V91', '#204873', 2.8);
      line('M27 33 L27 73 M64 35 L74 32', glow, 3);
      break;
    case 'egg':
      shape('M8 56 C6 39 22 39 26 26 C32 8 56 10 65 22 C73 33 93 27 92 52 C91 73 73 68 65 81 C53 98 35 82 24 80 Q7 76 8 56Z', cream);
      shape('M14 54 Q15 45 26 40 C34 33 33 18 48 19 Q61 19 64 34 Q88 36 86 50 Q78 70 52 76 Q14 81 14 54Z', '#fffef1', null);
      oval(51,54,24,22,shade);
      oval(49,49,23,22,round(41,39,32,'#fff788','#ffbf00','#f07300'),0,'#ba5713',2.6);
      shine(40,41,1.1);
      break;
    case 'lettuce':
      shape('M42 92 C24 84 7 69 12 51 C1 40 9 24 24 27 C20 12 36 5 46 15 Q62 0 73 21 Q96 20 88 44 Q99 59 78 71 Q69 88 42 92Z', greens, forest);
      shape('M43 90 Q0 44 32 42 Q32 25 48 32 Q66 15 68 39 Q93 41 63 80Z', wash('#ffff9b','#b3e82c','#299347'), forest, 2.6);
      shape('M44 89 Q8 79 11 50 Q42 55 53 85 Q61 57 89 48 Q83 94 44 89Z', greens, forest, 2.8);
      line('M48 88 Q43 70 24 62 M50 85 Q50 60 56 42 M51 85 L75 63', '#daff8a', 4);
      line('M51 64 L39 51 M53 58 L65 49', '#eaff9d');
      break;
    case 'blueberry':
      ctx.translate(-1.5, 0);
      leaf();
      for (const [x,y] of [[34,37],[69,52],[39,69]]) {
        oval(x,y,23,23,round(x-9,y-11,34,'#93ecff','#4288fc','#364cc0','#21185d'),0,'#19265c',3);
        shape(`M${x} ${y-12} l4 5 8 -1 -4 7 3 6 -8 -1 -5 6 -2 -8 -7 -3 7 -4Z`, '#182554','#7a99ed',1.7);
        shine(x-13,y-11,.74);
      }
      break;
    case 'orange':
      oval(49,54,40,38,round(33,35,61,'#ffe76a','#ffaf08','#ff7600','#d94a07'),0,ink,3.2);
      line('M48 23 L41 10', ink, 5);
      leaf();
      shine(28,34,1.25);
      for(const [x,y] of [[65,63],[74,55],[70,72],[57,76],[48,71],[78,65],[34,77],[62,81]]) {
        oval(x,y+1.5,1.6,1.6,'#ffbc42');
        oval(x,y,1.5,1.5,'#c94c0b');
      }
      break;
    case 'strawberry':
      ctx.translate(-1.25, -1);
      ctx.scale(1.025, 1.025);
      shape('M48 26 C17 9 2 38 22 66 Q50 115 79 66 C100 29 75 12 48 26Z', red);
      for(const [x,y] of [[22,41],[37,44],[53,47],[69,43],[80,37],[30,56],[46,60],[62,58],[74,53],[41,73],[56,74]]) {
        oval(x,y,2.8,4.7,'#b4182f',.02*(x-50));
        oval(x,y-1,2,3.3,'#fff489',.02*(x-50));
      }
      shape('M46 22 Q35 11 20 16 L32 25 L23 32 L43 29 L51 39 L56 28 L77 32 L65 21 L75 14 Q60 13 55 20 L58 9 L50 8Z', greens, forest,2.8);
      line('M20 34 Q15 40 20 50',glow,3);
      break;
    case 'corn':
      shape('M19 73 Q21 40 61 12 C84 -3 98 24 81 49 Q65 76 31 85Z',gold);
      for(let row=0;row<6;row++) {
        for(let col=0;col<4;col++) {
          if(row===0 && (col===0 || col===3)) continue;
          const x=60+6.5*col-5.7*row, y=12+5.6*col+6.5*row;
          oval(x,y,5,5.4,round(x-2,y-2,9,'#fff79d','#ffc821','#fe8807'),.68,'#d7790d',1.4);
          oval(x-2,y-2,2,1,glint,-.55);
        }
      }
      shape('M17 75 Q4 53 16 29 Q40 47 32 68 Q53 45 92 49 Q65 84 36 83 L23 93 L10 84Z', greens,forest);
      line('M23 78 L17 46 M27 80 Q47 61 74 55','#bcf458',3);
      break;
    case 'mushroom':
      shape('M39 44 Q39 58 27 72 C11 97 78 99 70 75 Q60 55 63 44Z',cream);
      oval(50,53,41,12,'#a94a22',0,ink,3);
      shape('M9 53 C4 36 23 10 50 10 C76 10 95 35 91 53 Q84 61 64 53 Q48 48 31 54 Q15 60 9 53Z',wash('#ffcc6b','#fa7826','#a52f13','#6d2119'));
      line('M19 39 Q25 23 42 19',glint,4.5);
      oval(53,18,4,2,glint);
      line('M36 81 L42 69 M59 80 L56 70','#d18c53',3);
      line('M24 48 Q43 39 75 48','#ffbc59',2);
      break;
    case 'watermelon':
      shape('M8 47 L47 14 L92 42 C90 99 14 102 8 47Z',greens,forest);
      shape('M10 47 L47 14 L90 42 C84 87 20 92 10 47Z','#faffbe',null);
      shape('M12 45 L47 14 L88 41 C80 79 22 83 12 45Z',red,'#8f2331',2.6);
      line('M20 45 L46 22 L76 40','#ffb699',3);
      for(const [x,y] of [[31,48],[49,55],[67,46],[46,36]]) oval(x,y,2.6,4.6,'#421728',.035*(x-49));
      line('M26 73 Q51 92 76 70','#8cde3c',3);
      break;
    case 'broccoli':
      shape('M41 93 L42 65 L16 45 L25 35 L47 52 L47 29 H61 L59 53 L79 38 L86 49 L62 68 L63 89Z',wash('#80c627','#cbf562','#419631'),forest);
      line('M48 84 L50 62 L31 45 M55 65 L70 51','#e0fc8a',3.5);
      for (const [x,y] of [[49,25],[25,37],[73,36],[50,43]]) {
        ctx.save();
        ctx.translate(x,y);
        const fill = round(-6,-9,27,'#a1e538','#32ae3b','#09613a');
        shape('M-15 3 Q-21 -9 -9 -11 Q-3 -23 8 -14 Q20 -14 16 -2 Q23 8 10 12 Q3 21 -6 13 Q-20 14 -15 3Z',fill,forest,2.8);
        line('M-11 -4 Q-9 -9 -5 -7 Q-2 -14 3 -10','#c3f65d',3);
        oval(7,-4,2,2,'#98db38');
        ctx.restore();
      }
      break;
    case 'pear':
      line('M49 29 Q48 17 40 10',ink,6);
      leaf();
      shape('M48 22 C33 22 36 39 23 52 C-7 99 97 111 83 61 C80 50 68 45 64 32 Q61 20 48 22Z',round(36,48,53,'#fff78a','#d4eb3e','#82bd22','#367922'),forest);
      line('M29 58 Q39 47 41 36',glow,6);
      shine(29,60,.9);
      for(const [x,y] of [[52,76],[61,72],[67,65],[71,75],[64,81],[43,82]]) oval(x,y,1.3,1.3,'#6a7f1a');
      break;
  }
  ctx.restore();
}
