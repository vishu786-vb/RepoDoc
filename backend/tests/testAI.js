const path = require('path');
const dotenv = require('dotenv');

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../.env') });
// Fallback if .env is placed in parent directory
if (!process.env.AI_API_KEY && !process.env.GEMINI_API_KEY) {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const { summarizeReadme, generateReleaseNotes } = require('../src/services/aiService');

// Check if key is loaded without exposing its value
const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
console.log(`API key loaded: ${apiKey && apiKey.trim() !== '' ? 'yes' : 'no'}`);

const sampleReadme = `
# TaskMaster CLI

A simple and lightweight command-line task manager built with Node.js and SQLite.

## Overview
TaskMaster allows developers to organize daily tasks directly from the terminal without context-switching.
It includes task prioritization, deadline alerts, and automatic local SQLite synchronization.

## Features
- Add, complete, and delete tasks in seconds.
- Filter tasks by urgency and project tags.
- Offline-first SQLite local storage.
- Colored terminal output for quick scanning.

## Getting Started
Ensure you have Node.js 18+ installed on your system.
Install dependencies using:
\`\`\`bash
npm install
npm run start
\`\`\`
`;

const sampleMetadata = {
  name: 'taskmaster-cli',
  description: 'A simple and lightweight CLI task manager',
  stars: 142,
  language: 'JavaScript',
};

const sampleCommits = [
  {
    message: 'feat(tags): add support for tagging tasks by category (#45)',
    author: 'alice',
    date: '2026-11-20T10:00:00Z',
  },
  {
    message: 'fix: resolve crash when completing already completed task (#47)',
    author: 'bob',
    date: '2026-11-21T11:15:00Z',
  },
  {
    message: 'perf: optimize sqlite query indexing for overdue task checks',
    author: 'charlie',
    date: '2026-11-21T14:30:00Z',
  },
  {
    message: 'docs: update installation prerequisites and node version requirement',
    author: 'alice',
    date: '2026-11-22T09:00:00Z',
  },
  {
    message: 'fix(cli): colorize error messages properly on Windows terminals',
    author: 'david',
    date: '2026-11-22T12:00:00Z',
  },
];

async function runTest() {
  const modelName = process.env.AI_MODEL || 'gemini-3.8-flash';
  console.log(`\n=== Testing AI Service (Google Gemini - ${modelName}) ===\n`);

  if (!apiKey || apiKey.trim() === '') {
    console.warn('⚠️  Notice: API key is not set in your .env file.');
    console.log('Testing error handling when API key is missing...');

    try {
      await summarizeReadme(sampleReadme, sampleMetadata);
      console.error('❌ Expected error for missing API key, but function did not throw.');
    } catch (err) {
      console.log('✅ Correctly caught missing key error:', err.message);
    }

    try {
      await generateReleaseNotes(sampleCommits);
      console.error('❌ Expected error for missing API key, but function did not throw.');
    } catch (err) {
      console.log('✅ Correctly caught missing key error:', err.message);
    }

    console.log('\n💡 Add your Gemini API key to .env (AI_API_KEY=...) to test live AI generation.\n');
    return;
  }

  console.log('API key detected. Running live AI tests...\n');

  try {
    // 1. Test summarizeReadme
    console.log('1. Testing summarizeReadme()...');
    const summary = await summarizeReadme(sampleReadme, sampleMetadata);
    console.log('\n--- README Summary Output ---\n');
    console.log(summary);
    console.log('\n-----------------------------\n');

    // Small pause to respect free-tier API rate limits
    await new Promise((resolve) => setTimeout(resolve, 2500));

    // 2. Test generateReleaseNotes
    console.log('2. Testing generateReleaseNotes()...');
    const releaseNotes = await generateReleaseNotes(sampleCommits);
    console.log('\n--- Release Notes Output ---\n');
    console.log(releaseNotes);
    console.log('\n----------------------------\n');

    console.log(`✅ Both AI functions tested and executed successfully with ${modelName}!`);
  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    process.exitCode = 1;
  }
}

runTest();
