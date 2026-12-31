export type User = {
  chat_id: number,
  username: string | null,
  first_name: string,
  join_time: number,
  subscription_end: number,
  last_message_timestamp: number,
  status?: number
}
export type KhamsatRequest = {
  title: string,
  link: string,
  timestamp: number | 0
}

export type ChatMember = {
  ok: Boolean,
  result: {
    user: {
      id: Number,
      is_bot: Boolean,
      first_name: String,
      username: String,
      language_code: String
    },
    status: 'member' | 'creator' | 'administrator' | 'restricted' | 'left' | 'kicked'
  }
}

export const currentTimestamp = (): number => Math.floor(Date.now() / 1000);

export function secondsToDuration(seconds: number) {
  // AI Generated Function
  seconds = Math.max(0, Math.floor(Number(seconds) || 0));

  const units: {name: string, secs: number}[] = [
    { name: 'months', secs: 30 * 24 * 3600 }, // 30 days
    { name: 'weeks',  secs: 7 * 24 * 3600 },
    { name: 'days',   secs: 24 * 3600 },
    { name: 'hours',  secs: 3600 },
    { name: 'minutes',secs: 60 },
    { name: 'seconds',secs: 1 }
  ];

  const result: any = {};
  let remaining = seconds;

  for (const u of units) {
    result[u.name] = Math.floor(remaining / u.secs);
    remaining %= u.secs;
  }

  return result;
}

export function bot(api_endpoint: string, url_path: string, body: any): Promise<Response> {
  return fetch(`${api_endpoint}/${url_path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({parse_mode: 'HTML', ...body}),
  });
}

export async function sendMessageForAll(api_endpoint: string, chat_ids: number[], message: string): Promise<void> {
  for (const chat_id of chat_ids) {
    await bot(api_endpoint, 'sendMessage', {
      chat_id: chat_id,
      text: message
    });
  }
}

export function GMTtoTimestamp(gmt: string): number {
    // Convert postTime to ISO 8601 format to avoid NaN
    const splittedPostTime = gmt.replaceAll('&#x2F;', '/').replace(/\sGMT/i, 'Z').split(' ');    
    const fixedPostDate = splittedPostTime[0].split('/').reverse().join('-');
    const validPostTimeForamt = fixedPostDate + 'T' + splittedPostTime[1];
    const timestampMilliseconds = new Date(validPostTimeForamt);
    // Convert to Unix timestamp (in seconds)
    return Math.floor(timestampMilliseconds.getTime() / 1000);
}

export function extractKhamsatRequests(html: string): KhamsatRequest[] {
  const titleLinkRe = /\<h3\sclass\=\"details-head\"\>\<a\sclass\=\"ajaxbtn\"\shref\=\"(.*?)\">([^>]+)\<\/a\>/g;
  const postTimeRe = /\<span\sdir\=\"ltr\"\stitle\=\"([^"]+)\"\>/g;
  let titleLinkData;
  let postTimeData;
  let extractedData: KhamsatRequest[] = [];
  let i = 0;
  // extract title, link
  while ((titleLinkData = titleLinkRe.exec(html)) !== null) {
    extractedData.push({ title: titleLinkData[2], link: 'https://khamsat.com'+titleLinkData[1], timestamp: 0 });
  }
  
  // extract post time
  while ((postTimeData = postTimeRe.exec(html)) !== null) {
    extractedData[i]['timestamp'] = GMTtoTimestamp(postTimeData[1]);
    i++;
  }

  return extractedData;
}

export async function khamsatRequests(): Promise<KhamsatRequest[]> {
  // get html
  const html = await fetch('https://khamsat.com/community/requests', {
    headers: {
      'user-agent': 'Mozilla/5.0 (Linux; Android 9; ANE-LX1 Build/HUAWEIANE-L01; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/83.0.4103.96 Mobile Safari/537.36'
    }
  });

  let allRequests: KhamsatRequest[] = extractKhamsatRequests(await html.text());

  allRequests.sort((a, b) => a.timestamp - b.timestamp);

  return allRequests;
}

export async function sendNewRequests(BASE_URL: string, env: Cloudflare.Env): Promise<KhamsatRequest[]> {
  const requests = await khamsatRequests();
  const current_timestamp = currentTimestamp();
  let usersToBeUpdated: number[] = [];

  const lastTimestamp: number = await env.KV_DB.get('last_timestamp', 'json') ?? 0;
  const users: User[] = await env.KV_DB.get('users', 'json') ?? [];

  // get users chat_ids to be used in sending messages
  const chat_ids = users.filter((user: User) => {
    // subscription_end = 1 => user has no subscription
    if (user.subscription_end == 0) return true; // subscription has no subscription end
    if (user?.status === 0) return false; // user is inactive
    if (user.subscription_end < current_timestamp) {
      if ((current_timestamp - user.last_message_timestamp) >= 172800) { // 48 hours
        usersToBeUpdated.push(user.chat_id);
        return true;
      }

      return false;
    }
    return true; // if user has a valid subscription
  }).map((user: User) => user.chat_id);

  let newTimestamp = lastTimestamp;

  for (const request of requests) {
    if (request.timestamp <= lastTimestamp) continue;
    if (request.timestamp > newTimestamp) { newTimestamp = request.timestamp; }
    await sendMessageForAll(
      `${BASE_URL}${env.BOT_API_TOKEN}`, 
      chat_ids, 
      `طلب جديد: ${request.title}\n\n${request.link}`
    );
  }
  // send need subscription message for users that has no subscription
  await sendMessageForAll(
    `${BASE_URL}${env.BOT_API_TOKEN}`, 
    usersToBeUpdated, 
    '<b>إذا لم تكن تصلك التنبيهات الجديدة بشأن طلبات الخدمات الغير موجودة على موقع خمسات بشكل منتظم فهذا يعنى أنك غير مشترك فى البوت.\n\nللإشتراك تواصل معنا @superagrieng</b>'
  );
  
  // Update timestamp in database
  if (newTimestamp > lastTimestamp) { await env.KV_DB.put('last_timestamp', String(newTimestamp)); }
  
  if (usersToBeUpdated.length) {
    // update users last_message_timestamp
    const lastMessageTimestampUpdated = users.map((user: User) => {
      if (usersToBeUpdated.indexOf(user.chat_id) !== -1) {
        return {...user, last_message_timestamp: current_timestamp}
      }
      return user
    });

    await env.KV_DB.put('users', JSON.stringify(lastMessageTimestampUpdated));
  }

  return requests;
}

export async function getInactiveUsers(BASE_URL: string, env: Cloudflare.Env): Promise<Number[]> {
  const users: User[] = await env.KV_DB.get('users', 'json') ?? [];
  const inactiveUserIds: Number[] = [];
  for (const user of users) {    
    if (user?.status === 1 || user?.status === undefined) { // undefined for current users, updating the db
      const result = await bot(`${BASE_URL}${env.BOT_API_TOKEN}`, 'sendChatAction',
        {
          chat_id: user.chat_id,
          action: 'typing'
        }
      );
      if (result.status == 403) inactiveUserIds.push(user.chat_id);
    }
  }  

  return inactiveUserIds;
}

export async function updateUsersStatus(env: Cloudflare.Env, userIds: Number[], status: number=0) {
  // 0 => inactive, 1 => active
  if (userIds.length == 0) return;
  const users: User[] = await env.KV_DB.get('users', 'json') ?? [];
  let changed = false;
  for (const user of users) {
    if (userIds.includes(user.chat_id)) {
      if (user?.status === status) continue; // avoid nonsense update
      user.status = status; changed = true;
    }
  }
  
  if (changed) await env.KV_DB.put('users', JSON.stringify(users));

  return;
}