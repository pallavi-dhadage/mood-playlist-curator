const express = require('express');
const SpotifyWebApi = require('spotify-web-api-node');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const spotifyApi = new SpotifyWebApi({
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  redirectUri: process.env.REDIRECT_URI || 'http://127.0.0.1:8888/callback'
});

let accessToken = null;

app.get('/test', (req, res) => {
  res.json({ 
    message: 'Server is running properly!',
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

app.get('/login', (req, res) => {
  const scopes = ['user-read-private', 'user-read-email', 'playlist-read-private'];
  const authorizeURL = spotifyApi.createAuthorizeURL(scopes, 'state');
  res.redirect(authorizeURL);
});

app.get('/callback', async (req, res) => {
  const code = req.query.code;
  
  try {
    const data = await spotifyApi.authorizationCodeGrant(code);
    accessToken = data.body['access_token'];
    spotifyApi.setAccessToken(accessToken);
    res.redirect('http://127.0.0.1:3000/frontend.html?auth_success=true');
  } catch (err) {
    console.error('Error:', err);
    res.redirect('http://127.0.0.1:3000/frontend.html?auth_error=true');
  }
});

app.get('/me', async (req, res) => {
  if (!accessToken) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  spotifyApi.setAccessToken(accessToken);
  
  try {
    const data = await spotifyApi.getMe();
    res.json(data.body);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get user' });
  }
});

app.post('/generate-playlist', async (req, res) => {
  const { mood } = req.body;
  
  if (!accessToken) {
    return res.status(401).json({ error: 'Not authenticated with Spotify' });
  }
  
  spotifyApi.setAccessToken(accessToken);
  
  const moodMap = {
    happy: ['pop', 'dance'],
    sad: ['acoustic', 'piano'],
    angry: ['rock', 'metal'],
    neutral: ['chill', 'ambient'],
    surprised: ['electronic', 'indie'],
    fearful: ['classical', 'calm'],
    disgusted: ['alternative', 'grunge']
  };
  
  const seeds = moodMap[mood?.toLowerCase()] || ['pop'];
  
  try {
    const recommendations = await spotifyApi.getRecommendations({
      seed_genres: seeds.slice(0, 2),
      limit: 10,
      min_popularity: 50
    });
    
    const tracks = recommendations.body.tracks.map(track => ({
      id: track.id,
      name: track.name,
      artist: track.artists[0].name,
      albumArt: track.album.images[0]?.url,
      spotifyUrl: track.external_urls.spotify
    }));
    
    res.json({ 
      mood, 
      tracks, 
      count: tracks.length,
      message: `Generated ${tracks.length} songs for ${mood} mood`
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Failed to get recommendations' });
  }
});

app.get('/', (req, res) => {
  res.json({ 
    message: 'Mood Playlist Curator API',
    endpoints: ['/test', '/login', '/me', '/generate-playlist']
  });
});

const PORT = process.env.PORT || 8888;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on http://127.0.0.1:${PORT}`);
  console.log(`📋 Test endpoint: http://127.0.0.1:${PORT}/test`);
  console.log(`🔐 Login URL: http://127.0.0.1:${PORT}/login`);
});
