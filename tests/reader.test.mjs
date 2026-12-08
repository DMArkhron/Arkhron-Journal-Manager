import test from "node:test";
import assert from "node:assert/strict";
import { mediaUrl, pageContent, videoEmbed } from "../scripts/reader.mjs";

const base = "https://foundry.example/table/game";
const settings = { base, route: path => "/table/" + path, isGM: false };

test("an image page retains its caption and resolves against the Foundry route prefix", () => {
  assert.deepEqual(pageContent({type:"image",src:"worlds/demo/portrait.webp",image:{caption:"The mayor"}}, settings), {
    image:true, src:"https://foundry.example/table/worlds/demo/portrait.webp", caption:"The mayor"
  });
});

test("video pages support local playback and approved providers", () => {
  assert.deepEqual(pageContent({type:"video", src:"media/intro.webm", video:{timestamp:12,loop:true,volume:0.6}}, settings), {
    video:true,src:"https://foundry.example/table/media/intro.webm",timestamp:12,loop:true,volume:0.6
  });
  assert.deepEqual(pageContent({type:"video",src:"https://youtu.be/9bZkp7q19f0",video:{timestamp:3}}, settings), {
    embed:true,src:"https://www.youtube-nocookie.com/embed/9bZkp7q19f0?start=3"
  });
  assert.equal(videoEmbed("https://vimeo.com/12345"), "https://player.vimeo.com/video/12345");
});

test("active URL schemes and deceptive provider names do not become inline content", () => {
  assert.equal(mediaUrl("javascript:void(0)", base), "");
  assert.equal(pageContent({type:"image",src:"data:text/html,test"}, settings), null);
  assert.equal(videoEmbed("https://youtube.com.example/embed/9bZkp7q19f0"), "");
});
