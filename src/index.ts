import { Env, Hono } from 'hono'
import { cors } from 'hono/cors'
import { bot, getInactiveUsers, sendNewRequests, updateUsersStatus, currentTimestamp, secondsToDuration } from './functions.js';
import type { User } from './functions.js';

type AppEnv = {
  Bindings: Cloudflare.Env,
}

const app = new Hono<AppEnv>();

const BASE_URL = 'https://api.telegram.org/bot';

app.use('*', cors());

app.get('/', async (c) => {
  return c.text(`Oops! Nothing Here ):
                 _  _
                | )/ )
             \\\\ |//,' __
             (")(_)-"()))=-
                (\\\\
                             _   _
  HEELP                     ( | / )
                          \\\\ \\|/,' __
    \\_o_/                 (")(_)-"()))=-
       )                     <\\\\
      /\\__
_____ \\ ________________________________
`)
})

// 251b42aeae3693 => random chars for more security
app.post('/bot/251b42aeae3693', async (c) => {
  const ENDPOINT = `${BASE_URL}${c.env.BOT_API_TOKEN}`;
  const data = await c.req.json();
  // console.log(data);

  // avoid unattended behaviour
  if (data.message?.from === undefined) return c.text('Done!');

  const user = data.message.from;
  const users: User[] = await c.env.KV_DB.get('users', 'json') ?? [];

  if (!users.some((u: User) => u.chat_id == user.id)) {
    // new user to add
    users.push({ chat_id: user.id, username: user.username ?? null, first_name: user.first_name, join_time: Math.floor(Date.now() / 1000), subscription_end: 1, last_message_timestamp: 0, status: 1 });
    await c.env.KV_DB.put('users', JSON.stringify(users));

    // send message to the new user
    await bot(ENDPOINT, 'sendMessage', {
      chat_id: user.id,
      text: `<b>مرحباً بك يا ${user.first_name}!</b>🎉\nيجب عليك الإشتراك فى البوت لتستطيع تلقى التنبيهات الخاصة بطلبات الخدمات الغير موجودة على موقع خمسات\n\n<b>للإشتراك تواصل معنا @superagrieng</b>\n\nهذا البوت غير رسمى ولا علاقة لشركة حسوب بهذا البوت`
    });
    await bot(ENDPOINT, 'sendMessage', {
      chat_id: user.id,
      text: `<b>💳 وسائل الدفع المتاحة 💳</b>
                          
          1️⃣ بايبال ( Paypal )
                          
          2️⃣ جميع المحافظ الإلكترونية - مثل ( Vodafone Cash, We Pay, Orange Cash, إلخ... )`
    });
  } else {
    // the hell of nested if ^_^
    // user already exists
    await updateUsersStatus(c.env, [user.id], 1);
    const userInfo = users.find((u) => u.chat_id == user.id);
    
    if (userInfo!.subscription_end === 0) {
      await bot(ENDPOINT, 'sendMessage', {
        chat_id: user.id,
        text: `إشتراكك فى البوت غير محدود ولا يوجد تاريخ انتهاء`
      });
    } else {
      const secondsLeft = userInfo!.subscription_end - currentTimestamp();
      if (secondsLeft > 60) {
        const subscriptionDuration = secondsToDuration(secondsLeft);
        await bot(ENDPOINT, 'sendMessage', {
          chat_id: user.id,
          text: `اشتراكك سينتهي بعد: ⏳ ${subscriptionDuration.months} شهر، ${subscriptionDuration.weeks} أسبوع، ${subscriptionDuration.days} يوم، ${subscriptionDuration.hours} ساعة، ${subscriptionDuration.minutes} دقيقة`
        });
      } else {
        await bot(ENDPOINT, 'sendMessage', {
          chat_id: user.id,
          text: `اشتراكك انتهى، يجب عليك تجديد الإشتراك لتصلك التنبيهات`
        });
        await bot(ENDPOINT, 'sendMessage', {
          chat_id: user.id,
          text: `<b>💳 وسائل الدفع المتاحة 💳</b>
                              
              1️⃣ بايبال ( Paypal )
                              
              2️⃣ جميع المحافظ الإلكترونية - مثل ( Vodafone Cash, We Pay, Orange Cash, إلخ... )`
        });
      }
    }

  }

  return c.text('Done!');
})

app.get('cron', async (c) => {
  await sendNewRequests(BASE_URL, c.env);
  
  return c.text('Done!');
})
app.get('cron2', async (c) => {
  // check users that blocked the bot, and update their status
  const inactiveUsers = await getInactiveUsers(BASE_URL, c.env);
  await updateUsersStatus(c.env, inactiveUsers, 0);
  
  return c.text('Done!');
})

// export default app
export default {
  // Hono app handles regular HTTP requests
  fetch: app.fetch,

  // scheduled function handles Cron triggers
  async scheduled(controller: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    // this some how is not working probably
    // i am using https://console.cron-job.org/ instead
    /*if (controller.cron == "* * * * *") {
      // the main function of the application
      await sendNewRequests(BASE_URL, env);
    } else if (controller.cron == "30 3 * * 1") {
      // check users that blocked the bot, and update their status
      const inactiveUsers = await getInactiveUsers(BASE_URL, env);
      await updateUsersStatus(env, inactiveUsers, 0);
    }*/

  }
};
