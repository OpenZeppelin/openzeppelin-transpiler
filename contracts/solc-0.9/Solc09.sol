// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.9.0;

contract Foo {
    uint256 public x = 1;

    constructor(uint256 y) {
        x += y;
    }
}

contract Bar is Foo {
    constructor() Foo(2) {}
}
